import { useSyncExternalStore } from 'react';

// Never put the account ID or the pairing key in here: this text gets copied and sent around.
const KEEP = 1000;
let lines: string[] = [];
const listeners = new Set<() => void>();

export function log(text: string) {
  const now = new Date();
  const time = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`;
  lines = [...lines.slice(1 - KEEP), `${time}  ${text}`];
  listeners.forEach((tell) => tell());
}

export function clearLog() {
  lines = [];
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

export const useLog = () => useSyncExternalStore(subscribe, () => lines);
