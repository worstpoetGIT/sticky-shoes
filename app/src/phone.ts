// For someone without a watch: the phone counts the steps, all day long and by itself. Our app only reads what it counted.
import { Pedometer } from 'expo-sensors';
import { dayStart, daysToRead } from './calc';
import { stepsCounted } from './core';
import { getData, hasWatch, savePhoneDay } from './data';
import { note, noted } from './db';
import { log } from './log';
import { phoneDay } from './phoneDay';

/** The phone forgets what is older */
const KEPT = 7;
const AGAIN = 4.5 * 60_000;
const SWITCH = 'count_steps';
/** The switch in Settings, see counting.ts */
export const countsOn = () => noted(SWITCH) !== 'off';
export const letCount = (on: boolean) => note(SWITCH, on ? 'on' : 'off');
let read = 0;
let reading: Promise<void> | null = null;

async function all() {
  const { today, days, activity, settings } = getData();
  const { granted } = await Pedometer.getPermissionsAsync();
  const now = Date.now() / 1000;
  for (const day of daysToRead(today, days, noted('phone_read'), KEPT)) {
    const [from, to] = [dayStart(day).getTime() / 1000, Math.min(now, dayStart(day, 1).getTime() / 1000)];
    // Without the permission the workouts still count
    const counted = granted && countsOn() ? await stepsCounted(from, to).catch((error) => void log(`✗ Steps of the phone: ${error}`)) : null;
    const workouts = activity.filter((item) => (item.end ?? item.time + item.minutes * 60_000) > from * 1000 && item.time < to * 1000);
    if (!counted?.steps && !workouts.length && day !== today) continue;
    savePhoneDay(day, phoneDay(day, counted?.minutes ?? [], workouts, settings.profile.weight, now), counted ?? null, day !== today);
  }
  note('phone_read', today);
}

/** `now`: also when it was read a moment ago */
export async function readPhone(at: 'now' | 'if old' = 'if old') {
  if (hasWatch() || (at === 'if old' && Date.now() - read < AGAIN)) return;
  read = Date.now();
  await (reading ??= all().catch((error) => log(`✗ Steps of the phone: ${error}`)).finally(() => (reading = null)));
}
