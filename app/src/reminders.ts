// Which notifications come in the next days, from what was planned. Sums only, so that it can be tested without a phone.
import { dayId, dayStart, isGymDay, moveDay } from './calc.ts';
import type { Data } from './data';
import { together } from './foods.ts';
import { aimOn, planOn, progress } from './gym.ts';
import { menuOf, SLOTS, type Slot } from './menu.ts';
import { howItIs } from './air/advice.ts';
import { judge } from './air/outside.ts';
import { span } from './activities.ts';
import { insightOf, rangeOf } from './insights.ts';
import type { Forecast } from './air/sky.ts';

/** When they come, in minutes after midnight */
const TIMES = { gym: 15 * 60 + 30, breakfast: 8 * 60, lunch: 13 * 60, dinner: 19 * 60, water: 16 * 60, weigh: 7 * 60 + 30, receipt: 10 * 60, outside: 9 * 60 };
export type Reminder = keyof typeof TIMES;
/** What can be turned on and off. The three meals are one. */
export const SWITCHES = [
  { id: 'meals', name: 'Breakfast, lunch and dinner', about: 'every day, until you wrote down what you ate', first: true, times: ['breakfast', 'lunch', 'dinner'] },
  { id: 'gym', name: 'Gym day', about: 'your goal and your exercises, on gym days', first: true, times: ['gym'] },
  { id: 'receipt', name: 'Workout Receipt', about: 'every Monday, for the week before', first: true, times: ['receipt'] },
  { id: 'outside', name: 'Good time for a run', about: 'half an hour before the best hour, once a day, not on gym days and not before', first: false, times: ['outside'] },
  { id: 'water', name: 'Water', about: 'until you reached your goal', first: false, times: ['water'] },
  { id: 'weigh', name: 'Weigh yourself', about: 'every Friday', first: true, times: ['weigh'] },
] as const satisfies { id: string; name: string; about: string; first: boolean; times: Reminder[] }[];
export type Switch = (typeof SWITCHES)[number]['id'];
/** Only what is different from the usual */
export type Reminders = { on?: Partial<Record<Switch, boolean>>; at?: Partial<Record<Reminder, number>> };

/** `first`: on until it is turned off. The phone shows none of them before it was allowed to. */
export const isOn = (reminders: Reminders | undefined, id: Switch) => reminders?.on?.[id] ?? SWITCHES.find((one) => one.id === id)!.first;
export const timeOf = (reminders: Reminders | undefined, kind: Reminder) => reminders?.at?.[kind] ?? TIMES[kind];
const switchOf = (kind: Reminder): Switch => SWITCHES.find(({ times }) => (times as readonly Reminder[]).includes(kind))!.id;

/** `time` in seconds since 1970 */
export type Notice = { id: string; kind: Reminder; title: string; body: string; time: number };

/** iOS keeps no more than 64 */
const DAYS = 7;
const MOST = 60;
/** The receipt comes every week, also when the app was not opened in between */
const WEEKS = 8;
/** What was written down so long before a meal was that meal */
const AROUND = 2.5 * 3_600_000;
const LONG = 160;
const cut = (text: string) => (text.length > LONG ? `${text.slice(0, LONG - 1).trimEnd()}…` : text);

/** Good enough to call someone outside, and long enough before to put the shoes on */
const NICE = 75;
const BEFORE = 30 * 60_000;

/** The best hour for a run on each of the next days that the forecast knows. `told`: the day on which it was said already. */
function goodHours({ settings, activity }: Data, now: number, { hours, shift = 0 }: Forecast, told?: string): Notice[] {
  // A place far away says nothing about the weather at the door
  if (shift || !isOn(settings.reminders, 'outside')) return [];
  const days = new Map<string, typeof hours>();
  for (const hour of hours) {
    const time = new Date(hour.time);
    const day = dayId(time);
    const early = dayStart(day).getTime() + timeOf(settings.reminders, 'outside') * 60_000;
    if (time.getHours() < 7 || time.getHours() > 20 || hour.time - BEFORE < Math.max(now, early) || judge(hour, 'run').points < NICE) continue;
    days.set(day, [...(days.get(day) ?? []), hour]);
  }
  return [...days].flatMap(([day, own]) => {
    if (day === told || isGymDay(day, settings) || activity.some((item) => item.day === day && item.type.endsWith('run'))) return [];
    const top = Math.max(...own.map((hour) => judge(hour, 'run').points));
    const best = own.find((hour) => judge(hour, 'run').points >= top - 6)!;
    return [{ id: `outside-${day}`, kind: 'outside' as const, title: `Good for a run at ${new Date(best.time).getHours()}:00`, body: `It is ${howItIs(best)}. Only if you feel like it.`, time: (best.time - BEFORE) / 1000 }];
  });
}

/** What the last week was, once it is over. No weight: others may see the lock screen. */
export function weekInShort(data: Data): string {
  const { total, workouts, numbers, headline } = insightOf(data, 'Week', rangeOf('Week', data.today, -1));
  const asleep = numbers.find(({ id }) => id === 'sleep');
  const facts = [
    total && `${total.steps.toLocaleString('en-GB')} steps`,
    total && workouts.length > 0 && `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'}`,
    asleep && `${span(asleep.value)} of sleep a night`,
  ].filter(Boolean);
  return facts.length ? `${facts.join(', ')}.${headline ? ` ${headline}` : ''}` : '';
}

export function noticesOf(data: Data, now: number, forecast?: Forecast, told?: string): Notice[] {
  const { settings, today, food, lifts, water, activity } = data;
  const { reminders } = settings;
  const found: Notice[] = forecast ? goodHours(data, now, forecast, told) : [];
  for (let ahead = 0; ahead < WEEKS * 7; ahead++) {
    const day = moveDay(today, ahead);
    const week = dayStart(day).getDay();
    const say = (kind: Reminder, title: string, body: string) => {
      if (!isOn(reminders, switchOf(kind))) return;
      // By the clock on the wall, also on the days it is put forward or back
      const minutes = timeOf(reminders, kind);
      const time = new Date(dayStart(day));
      time.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      if (time.getTime() > now) found.push({ id: `${kind}-${day}`, kind, title, body: cut(body), time: time.getTime() / 1000 });
    };

    // Until Monday nobody knows the numbers. The app is woken in time to put them in.
    if (week === 1) say('receipt', 'Your Workout Receipt', (!ahead && weekInShort(data)) || 'See how your last week went.');
    if (ahead >= DAYS) continue;
    if (isGymDay(day, settings)) {
      const plan = progress(planOn(day, settings), lifts.find((one) => one.day === day)?.sets ?? []);
      const been = activity.some((item) => item.day === day && item.type === 'strength');
      const open = plan.each.filter((one) => !one.done).map(({ name }) => name);
      if (!been && (!plan.each.length || open.length)) say('gym', 'Gym day', [aimOn(day, settings), open.join(', ')].filter(Boolean).join('. ') || 'Your gym day goals count today.');
    }
    const eaten = food.filter((item) => item.day === day);
    const menu = menuOf(settings.foodPlan?.[week], eaten);
    for (const { id, name } of SLOTS) {
      if (menu.some((meal) => meal.id === id)) continue;
      const due = dayStart(day).getTime() + timeOf(reminders, id) * 60_000;
      // Written down already, a little earlier
      if (!eaten.some(({ time }) => time > due - AROUND)) say(id, name, 'What are you having? Tap to write it down.');
    }
    for (const { id, name, words, items, open, done } of menu) {
      if (done) continue;
      const kcal = items.length ? `${together(open).calories} kcal` : '';
      say(id satisfies Slot, name, [words, open.map((item) => item.name).join(', '), kcal].filter(Boolean).join(' · '));
    }
    const drunk = water.reduce((sum, drink) => sum + (drink.day === day ? drink.ml : 0), 0);
    if (settings.water && drunk < settings.water) say('water', 'Time for some water', 'A bottle now makes the rest of the day easier.');
    if (week === 5 && !settings.weights?.[day]) say('weigh', 'Weigh yourself', 'After the toilet, before you eat or drink. Only the average counts.');
  }
  return found.sort((a, b) => a.time - b.time).slice(0, MOST);
}

/** "Today 13:45", "Tomorrow 08:00", "Fri 07:30". `time` in seconds since 1970. */
export function whenOf(time: number, now: number): string {
  const [at, today] = [new Date(time * 1000), dayId(new Date(now))];
  const day = dayId(at);
  const name = day === today ? 'Today' : day === moveDay(today, 1) ? 'Tomorrow' : at.toLocaleDateString('en-GB', { weekday: 'short' });
  return `${name} ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}
