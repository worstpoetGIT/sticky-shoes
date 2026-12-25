// Hands the phone its notifications for the next days, and again after every change. iOS shows them by itself, also when our app is closed.
import { AppState } from 'react-native';
import { notices } from './core';
import { getData, onData } from './data';
import { noted } from './db';
import { log } from './log';
import { noticesOf } from './reminders';

let last = '';
let timer: ReturnType<typeof setTimeout> | undefined;
/** `again`: also when nothing changed, because the phone may allow it only now */
export function planNotices(again = false) {
  if (again) last = '';
  const list = noted('email') ? noticesOf(getData(), Date.now()) : [];
  const text = JSON.stringify(list);
  if (text === last) return;
  last = text;
  notices.plan(list.map(({ id, kind, title, body, time }) => ({ id, page: kind, title, body, time }))).catch((error) => {
    last = '';
    log(`✗ Notifications: ${error}`);
  });
}
// A sync changes many things in a row
onData(() => {
  clearTimeout(timer);
  timer = setTimeout(planNotices, 100);
});
AppState.addEventListener('change', (now) => planNotices(now === 'active'));
planNotices();
