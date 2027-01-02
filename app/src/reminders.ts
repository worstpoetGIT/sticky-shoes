// Which notifications come in the next days, from what was planned. Sums only, so that it can be tested without a phone.
import { dayId, dayStart, isGymDay, moveDay } from './calc.ts';
import type { Data } from './data';
import { isShake, AHEAD, together } from './foods.ts';
import { aimOn, planOn, progress } from './gym.ts';
import { menuOf, SLOTS, type Slot } from './menu.ts';
import { span } from './activities.ts';
import { insightOf, rangeOf } from './insights.ts';
import { hoursOf, IN_A_DAY, thirstWords } from './thirst.ts';
import { isLastOfMonth, toldOf, type Kept } from './stress.ts';

/** When they come, in minutes after midnight */
const TIMES = { gym: 15 * 60 + 30, breakfast: 8 * 60, lunch: 13 * 60, dinner: 19 * 60, weigh: 7 * 60 + 30, receipt: 10 * 60, stress: 21 * 60, stressweek: 9 * 60, /** Every hour, see thirst.ts */ water: 0 };
export type Reminder = keyof typeof TIMES;
/** What can be turned on and off. The three meals are one. */
export const SWITCHES = [
  { id: 'meals', name: 'Breakfast, lunch and dinner', about: 'every day, until you wrote down what you ate', first: true, times: ['breakfast', 'lunch', 'dinner'] },
  { id: 'gym', name: 'Gym day', about: 'your goal and your exercises, on gym days', first: true, times: ['gym'] },
  { id: 'receipt', name: 'Workout Receipt', about: 'every Monday, for the week before', first: true, times: ['receipt'] },
  { id: 'stress', name: 'Stress report', about: 'every evening, and on the last one of a month for all of it', first: true, times: ['stress'] },
  { id: 'stressweek', name: 'Stress of the week', about: 'every Monday, for the week before', first: true, times: ['stressweek'] },
  { id: 'water', name: 'Water', about: 'every hour from 6:00 to 1:00 at night, until you reached your goal. Ignore it, and it gets rude.', first: false, times: ['water'] },
  { id: 'weigh', name: 'Weigh yourself', about: 'every Friday', first: true, times: ['weigh'] },
] as const satisfies { id: string; name: string; about: string; first: boolean; times: Reminder[] }[];
export type Switch = (typeof SWITCHES)[number]['id'];
/** Only what is different from the usual */
export type Reminders = { on?: Partial<Record<Switch, boolean>>; at?: Partial<Record<Reminder, number>> };

/** `first`: on until it is turned off. The phone shows none of them before it was allowed to. */
export const isOn = (reminders: Reminders | undefined, id: Switch) => reminders?.on?.[id] ?? SWITCHES.find((one) => one.id === id)!.first;
export const timeOf = (reminders: Reminders | undefined, kind: Reminder) => reminders?.at?.[kind] ?? TIMES[kind];
/** When breakfast, lunch and dinner are, as somebody set their notifications. Also when those are off. */
export const mealTimes = (reminders: Reminders | undefined) => ({ breakfast: timeOf(reminders, 'breakfast'), lunch: timeOf(reminders, 'lunch'), dinner: timeOf(reminders, 'dinner') });
const switchOf = (kind: Reminder): Switch => SWITCHES.find(({ times }) => (times as readonly Reminder[]).includes(kind))!.id;

/** `time` in seconds since 1970 */
export type Notice = { id: string; kind: Reminder; title: string; body: string; time: number };

/** iOS keeps no more than 64 */
const DAYS = 7;
const MOST = 60;
/** The receipt comes every week, also when the app was not opened in between */
const WEEKS = 8;
/** What was written down so long before a meal was that meal, as the food log asks for it */
const AROUND = AHEAD * 60_000;
const LONG = 160;
const cut = (text: string) => (text.length > LONG ? `${text.slice(0, LONG - 1).trimEnd()}…` : text);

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

/** The water, every hour until the goal is reached. It begins with yesterday, whose last ones come after midnight. */
function thirstOf({ settings, today, water }: Data, now: number): Notice[] {
  if (!settings.water || !isOn(settings.reminders, 'water')) return [];
  const drinks = (day: string) => water.filter((drink) => drink.day === day);
  return Array.from({ length: DAYS + 1 }, (_, index) => moveDay(today, index - 1)).flatMap((day) => {
    const own = drinks(day);
    const left = settings.water - own.reduce((sum, { ml }) => sum + ml, 0);
    // Whoever drank after midnight has heard it
    if (left <= 0 || (day < today && drinks(today).length)) return [];
    return hoursOf(day, own.map(({ time }) => time)).flatMap(({ minutes, ignored }) => {
      const time = new Date(dayStart(day));
      time.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      return time.getTime() > now ? [{ id: `water-${day}-${minutes}`, kind: 'water' as const, ...thirstWords(day, minutes, ignored, left), time: time.getTime() / 1000 }] : [];
    });
  });
}

export function noticesOf(data: Data, now: number, written: Kept = {}): Notice[] {
  const { settings, today, food, lifts, activity } = data;
  const { reminders } = settings;
  const found: Notice[] = [];
  for (let ahead = 0; ahead < WEEKS * 7; ahead++) {
    const day = moveDay(today, ahead);
    const week = dayStart(day).getDay();
    const say = (kind: Reminder, title: string, body: string, name: string = kind) => {
      if (!isOn(reminders, switchOf(kind))) return;
      // By the clock on the wall, also on the days it is put forward or back
      const minutes = timeOf(reminders, kind);
      const time = new Date(dayStart(day));
      time.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      if (time.getTime() > now) found.push({ id: `${name}-${day}`, kind, title, body: cut(body), time: time.getTime() / 1000 });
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
    // That was breakfast and lunch in one
    const brunched = eaten.some(({ meal }) => meal === 'brunch');
    for (const { id, name } of SLOTS) {
      if (menu.some((meal) => meal.id === id) || (id !== 'dinner' && brunched)) continue;
      const due = dayStart(day).getTime() + timeOf(reminders, id) * 60_000;
      // Written down already, a little earlier
      if (!eaten.some((item) => item.time > due - AROUND && !isShake(item) && item.meal !== 'snacks')) say(id, name, `What’s for ${name.toLowerCase()}? Tap to write it down.`);
    }
    for (const { id, name, words, items, open, done } of menu) {
      if (done || (id !== 'dinner' && brunched)) continue;
      const kcal = items.length ? `${together(open).calories} kcal` : '';
      say(id satisfies Slot, name, [words, open.map((item) => item.name).join(', '), kcal].filter(Boolean).join(' · '));
    }
    // Our app reads the watch about every 20 minutes, and then puts the numbers of the day in
    if (settings.watch !== 'none') {
      const { title, body } = ahead ? { title: 'Your stress today', body: 'The report of your day is ready.' } : toldOf(data, 'day', day, written);
      say('stress', title, body);
      if (isLastOfMonth(day)) {
        const { title, body } = ahead ? { title: 'Your month in stress', body: 'The report of the whole month is ready.' } : toldOf(data, 'month', day, written);
        say('stress', title, body, 'month');
      }
      // The numbers of the week are only complete once it is over
      if (week === 1) {
        const { title, body } = ahead ? { title: 'Your week in stress', body: 'The report of last week is ready.' } : toldOf(data, 'week', moveDay(day, -1), written);
        say('stressweek', title, body);
      }
    }
    if (week === 5 && !settings.weights?.[day]) say('weigh', 'Weigh yourself', 'After the toilet, before you eat or drink. Only the average counts.');
  }
  const thirst = thirstOf(data, now);
  // What comes first counts. The water of later days is planned when our app wakes up next.
  const first = (list: Notice[], most: number) => list.sort((a, b) => a.time - b.time).slice(0, most);
  const others = first(found, MOST - Math.min(IN_A_DAY, thirst.length));
  return first([...others, ...first(thirst, MOST - others.length)], MOST);
}

/** "Today 13:45", "Tomorrow 08:00", "Fri 07:30". `time` in seconds since 1970. */
export function whenOf(time: number, now: number): string {
  const [at, today] = [new Date(time * 1000), dayId(new Date(now))];
  const day = dayId(at);
  const name = day === today ? 'Today' : day === moveDay(today, 1) ? 'Tomorrow' : at.toLocaleDateString('en-GB', { weekday: 'short' });
  return `${name} ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}
