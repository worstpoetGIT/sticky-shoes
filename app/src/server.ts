// Signing in, and keeping the server and this phone the same
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { forgetEverything, onChange, reload } from './data';
import { note, noted, settle, unsent, type Stored } from './db';
import { log } from './log';
import { whenOpen } from './openingState';
import { keep } from './store';
import { leaveYumYum } from './yumyum';

/** The watch edition. The public edition has its own server and database. */
const SERVER = 'https://stickyshoes.fridayai.win/watch/v1';
const TOKEN = 'server_token';
const BATCH = 100;

type Account = { email: string | null; ready: boolean };
let state: Account = { email: null, ready: false };
const listeners = new Set<() => void>();
const set = (change: Partial<Account>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useAccount = () => useSyncExternalStore(subscribe, () => state);

let token: string | null = null;

export class Refused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** GET without a body */
export const askServer = <T>(path: string, body?: object) => ask<T>(path, body, body ? 'POST' : 'GET');

async function ask<T>(path: string, body?: object, method = 'POST'): Promise<T> {
  const cancel = new AbortController();
  const timer = setTimeout(() => cancel.abort(), 30_000);
  let answer: Response;
  let text: string;
  try {
    answer = await fetch(SERVER + path, {
      method,
      signal: cancel.signal,
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    text = await answer.text();
  } catch {
    throw new Error('No connection to the server. Check your internet.');
  } finally {
    clearTimeout(timer);
  }
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!answer.ok) throw new Refused(json?.error ?? `The server answered ${answer.status}.`, answer.status);
  return json;
}

let starting: Promise<void> | undefined;
/** Android may have started without a page, and then again with one */
export const start = () => (starting ??= begin());
export const isSignedIn = () => state.email !== null;

async function begin() {
  token = await SecureStore.getItemAsync(TOKEN).catch(() => null);
  if (token) await keep(TOKEN, token).catch(() => {}); // version 0.2 saved it for an unlocked phone only
  set({ ready: true, email: token && noted('email') });
  onChange(() => soon(1500));
  AppState.addEventListener('change', (now) => now === 'active' && soon(0));
  soon(0);
}

export const sendCode = (email: string) => ask('/code', { email });

export async function signIn(email: string, code: string) {
  const answer = await ask<{ token: string; email: string }>('/login', { email, code });
  // The copy on this phone belongs to whoever was signed in before
  if (noted('email') !== answer.email) {
    await leaveYumYum();
    forgetEverything();
  }
  note('email', answer.email);
  await keep(TOKEN, answer.token);
  token = answer.token;
  set({ email: answer.email });
  await sync();
}

/** False when something is not on the server yet and it cannot be reached */
export async function signOut(force = false) {
  if (!force) {
    await sync();
    if (unsent(1).length) return false;
  }
  await ask('/logout').catch(() => {});
  await leave();
  return true;
}

export async function deleteAccount() {
  await ask('/account', undefined, 'DELETE');
  await leave();
}

async function leave() {
  await leaveYumYum();
  await SecureStore.deleteItemAsync(TOKEN);
  token = null;
  forgetEverything();
  set({ email: null });
}

let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;

export function soon(wait: number) {
  if (!token) return;
  clearTimeout(timer);
  timer = setTimeout(() => whenOpen(() => void sync()), wait);
}

/** One at a time: a second call waits for the first, then looks again */
export async function sync() {
  while (running) await running;
  running = exchange().finally(() => (running = null));
  return running;
}

type Record = Omit<Stored, 'data'> & { data: unknown };

async function exchange() {
  if (!token) return;
  const mine = token;
  try {
    for (;;) {
      const sent = unsent(BATCH);
      const answer = await ask<{ records: Record[]; seq: number; more: boolean }>('/sync', {
        since: Number(noted('seq') ?? 0),
        records: sent.map((record) => ({ ...record, data: record.data && JSON.parse(record.data) })),
      });
      if (token !== mine) return; // signed out in the meantime
      settle(
        sent,
        answer.records.map((record) => ({ ...record, data: record.data === null ? null : JSON.stringify(record.data) })),
        answer.seq,
      );
      if (answer.records.length > sent.length) reload();
      if (!answer.more && !unsent(1).length) break;
    }
    note('all_here', '1');
    reload();
  } catch (error) {
    log(`✗ Server: ${error instanceof Error ? error.message : error}`);
    if (error instanceof Refused && error.status === 401) {
      // The copy on the phone stays, for when the same person signs in again
      await SecureStore.deleteItemAsync(TOKEN).catch(() => {});
      token = null;
      set({ email: null });
    } else soon(60_000);
  }
}
