// Reads the recipes someone saved in Yum Yum, a recipe app with a server of its own. It is signed in there once, with the
// address used in Yum Yum, which can be another one than here. Nothing is ever changed there.
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { note, noted } from './db';
import { merge, type Change, type Recipe } from './recipes';
import { keep } from './store';

const SERVER = 'https://yumyum.fridayai.win/v1';
const TOKEN = 'yumyum_token';
/** On this phone only */
const KEPT = 'yumyum';

type Kept = { email: string; recipes: Recipe[]; cursors: Record<string, number> };
type State = { email: string | null; recipes: Recipe[]; busy: boolean; problem: string };
const read = (): Kept | null => JSON.parse(noted(KEPT) || 'null');

const first = read();
let state: State = { email: first?.email ?? null, recipes: first?.recipes ?? [], busy: false, problem: '' };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useYumYum = () => useSyncExternalStore(subscribe, () => state);

class Refused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function ask<T>(path: string, body: object, token?: string | null, method = 'POST'): Promise<T> {
  const cancel = new AbortController();
  const timer = setTimeout(() => cancel.abort(), 30_000);
  let answer: Response;
  let text: string;
  try {
    answer = await fetch(SERVER + path, {
      method,
      signal: cancel.signal,
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });
    text = await answer.text();
  } catch {
    throw new Error('No connection to Yum Yum. Check your internet.');
  } finally {
    clearTimeout(timer);
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  if (!answer.ok) throw new Refused(json?.error?.message ?? `Yum Yum answered ${answer.status}.`, answer.status);
  return json;
}

export const sendYumYumCode = (email: string) => ask('/auth/request', { email });

export async function joinYumYum(email: string, code: string) {
  const answer = await ask<{ token: string; user: { email: string }; created: boolean }>('/auth/verify', { email, code, device: 'Sticky Shoes' });
  if (answer.created) {
    // Its server opens an account for any address. This one was not used there, so it goes away again.
    await ask('/account', { confirm: answer.user.email }, answer.token, 'DELETE').catch(() => {});
    throw new Error('There is no Yum Yum account with this address. Use the one you sign in with in Yum Yum.');
  }
  await keep(TOKEN, answer.token);
  note(KEPT, JSON.stringify({ email: answer.user.email, recipes: [], cursors: {} } satisfies Kept));
  set({ email: answer.user.email, recipes: [], problem: '' });
  await readYumYum();
}

type Pull = { changes: Change[]; cursors: Record<string, number>; more: boolean; gone: string[] };

/** Fetches what changed since the last time. What was there before can be used without internet. */
export async function readYumYum() {
  const token = await SecureStore.getItemAsync(TOKEN).catch(() => null);
  const kept = read();
  if (!token || !kept || state.busy) return;
  set({ busy: true, problem: '' });
  try {
    let { recipes, cursors } = kept;
    for (let more = true; more; ) {
      const answer = await ask<Pull>('/sync/pull', { cursors }, token);
      if (state.email !== kept.email) return; // disconnected in the meantime
      recipes = merge(recipes, answer.changes, answer.gone);
      ({ cursors, more } = answer);
      note(KEPT, JSON.stringify({ email: kept.email, recipes, cursors } satisfies Kept));
      set({ recipes });
    }
  } catch (error) {
    if (error instanceof Refused && error.status === 401) {
      await forget();
      set({ problem: 'Yum Yum signed our app out. Connect it again.' });
    } else set({ problem: error instanceof Error ? error.message : String(error) });
  } finally {
    set({ busy: false });
  }
}

async function forget() {
  await SecureStore.deleteItemAsync(TOKEN).catch(() => {});
  note(KEPT, 'null');
  set({ email: null, recipes: [], problem: '' });
}

export async function leaveYumYum() {
  const token = await SecureStore.getItemAsync(TOKEN).catch(() => null);
  if (token) await ask('/auth/logout', {}, token).catch(() => {});
  await forget();
}
