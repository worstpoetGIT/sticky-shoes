// Hands the phone its notifications for the next days, and again after every change. iOS shows them by itself, also when our app is closed.
import { AppState } from 'react-native';
import { notices, onNotice } from './core';
import { getData, onData, skipGym } from './data';
import { noted } from './db';
import { linesNow, onLines } from './lines';
import { log } from './log';
import { noticesOf } from './reminders';

let last = '';
let timer: ReturnType<typeof setTimeout> | undefined;
/** `again`: also when nothing changed, because the phone may allow it only now */
export function planNotices(again = false) {
  if (again) last = '';
  const list = noted('email') ? noticesOf(getData(), Date.now(), linesNow()) : [];
  const text = JSON.stringify(list);
  if (text === last) return;
  last = text;
  notices.plan(list.map(({ id, kind, title, body, time }) => ({ id, page: kind, title, body, time }))).catch((error) => {
    last = '';
    log(`✗ Notifications: ${error}`);
  });
}
// A sync changes many things in a row
const soon = () => {
  clearTimeout(timer);
  timer = setTimeout(planNotices, 100);
};
onData(soon);
onLines(soon);
/** "Not today" on the notification: that day counts as a normal one, and the watch gets its goals, see auto.ts */
function takeSkipped() {
  const days = noted('email') ? notices.skipped() : [];
  if (!days.length) return;
  for (const day of days) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) continue;
    log(`Gym on ${day}: not today`);
    skipGym(day);
  }
  notices.saved(days);
}
onNotice(takeSkipped);
AppState.addEventListener('change', (now) => {
  takeSkipped();
  planNotices(now === 'active');
});
takeSkipped();
planNotices();
