// Kept in the iPhone's Keychain
import * as SecureStore from 'expo-secure-store';
import { newDeviceId } from './core';

const DEVICE = 'device_id';
const ACCOUNT = 'account_id';
const KEY = 'watch_key';

export async function deviceId() {
  const saved = await SecureStore.getItemAsync(DEVICE);
  if (saved) return saved;
  const id = newDeviceId();
  await SecureStore.setItemAsync(DEVICE, id);
  return id;
}

export const accountId = async () => (await SecureStore.getItemAsync(ACCOUNT)) ?? '';
export const saveAccountId = (id: string) => SecureStore.setItemAsync(ACCOUNT, id);
export const isAccountId = (text: string) => /^\d{6,32}$/.test(text);

export const watchKey = () => SecureStore.getItemAsync(KEY);
export const saveWatchKey = (key: string) => SecureStore.setItemAsync(KEY, key);
export const forgetWatchKey = () => SecureStore.deleteItemAsync(KEY);
