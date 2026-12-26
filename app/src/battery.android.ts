import { native } from './native.android';

export const battery = { free: () => native.batteryFree(), allow: () => native.batteryAllow() };
