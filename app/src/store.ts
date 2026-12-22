// Kept in the iPhone's Keychain
import * as SecureStore from 'expo-secure-store';
import { newDeviceId } from './core';

const DEVICE = 'device_id';
const ACCOUNT = 'account_id';
const KEY = 'watch_key';

/** Readable while the phone is locked, for the syncs in the background */
export const keep = (name: string, value: string) =>
  SecureStore.setItemAsync(name, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });

/** What version 0.2 saved could only be read while the phone was unlocked */
export async function keepAgain() {
  for (const name of [DEVICE, ACCOUNT, KEY]) {
    const value = await SecureStore.getItemAsync(name);
    if (value) await keep(name, value);
  }
}

export async function deviceId() {
  const saved = await SecureStore.getItemAsync(DEVICE);
  if (saved) return saved;
  const id = newDeviceId();
  await keep(DEVICE, id);
  return id;
}

export const accountId = async () => (await SecureStore.getItemAsync(ACCOUNT)) ?? '';
export const saveAccountId = (id: string) => keep(ACCOUNT, id);
export const isAccountId = (text: string) => /^\d{6,32}$/.test(text);

export const watchKey = () => SecureStore.getItemAsync(KEY);
export const saveWatchKey = (key: string) => keep(KEY, key);
export const forgetWatchKey = () => SecureStore.deleteItemAsync(KEY);
