// New words for every stress report, from Google by our server. Only the kind of day goes there, and which words were used lately. No name, no numbers.
import { note, noted } from './db';
import { getData, hasWatch } from './data';
import { log } from './log';
import { isOn, timeOf } from './reminders';
import { askServer } from './server';
import { idOf, wantsLines, type Kept } from './stress';
import type { Quip } from './quips';

const KEPT = 'stress_lines';
/** So many are remembered, so that none of them comes twice */
const MOST = 40;
export const linesNow = (): Kept => JSON.parse(noted(KEPT) || '{}');
let tried = '';
const listeners = new Set<() => void>();
export const onLines = (tell: () => void) => void listeners.add(tell);

/** With every sync. Without an answer our own words are used. */
export async function bringLines() {
  const data = getData();
  const { reminders } = data.settings;
  if (!hasWatch() || noted('food_open') !== 'yes') return;
  const wanted = wantsLines(data, new Date(), { day: timeOf(reminders, 'stress'), week: timeOf(reminders, 'stressweek') }, linesNow());
  for (const { report, day, mood } of wanted) {
    if (!isOn(reminders, report === 'week' ? 'stressweek' : 'stress')) continue;
    const id = `${idOf(report, day)} ${mood}`;
    if (tried.includes(id)) continue;
    tried += `${id};`;
    try {
      const kept = linesNow();
      const quip = await askServer<Quip>('/lines', { report, mood: mood.toLowerCase(), used: Object.values(kept).slice(-30).map(({ title }) => title) });
      const { [idOf(report, day)]: _, ...others } = kept;
      note(KEPT, JSON.stringify(Object.fromEntries([...Object.entries(others), [idOf(report, day), { ...quip, mood }]].slice(-MOST))));
      listeners.forEach((tell) => tell());
    } catch (error) {
      log(`Words for the stress report: ${error}`);
    }
  }
}
