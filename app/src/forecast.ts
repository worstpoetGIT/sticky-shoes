// Where the weight goes when somebody keeps eating and moving like in the last seven days, and what our app has to say about it
import { KCAL_PER_KG, steadyWeight } from './burn.ts';
import { dayStart, moveDay } from './calc.ts';
import type { Data } from './data';
import { aimOfPlan, deficitsOf, judge, tallyOf } from './tally.ts';

/** So many whole days say something about a week */
export const ENOUGH = 3;
/** At least so far ahead, to the first day of a month: before that it is mostly water */
const AHEAD = 45;
/** Less than this until then is no change */
const STILL = 0.5;

export type Way =
  /** Losing or gaining as wanted */
  | 'down' | 'up'
  /** The target is reached before the day */
  | 'there'
  /** Nothing happens, although something should */
  | 'stuck'
  /** The other way round than wanted */
  | 'fatter' | 'thinner'
  /** Without a target */
  | 'same' | 'more' | 'less'
  /** Too little food to go on like this: no number, nobody should aim for it */
  | 'starving';
export type Forecast = { way: Way; kilos: number; change: number; date: string; target: number; days: number };

const halves = (value: number) => Math.round(value * 2) / 2;

/** Null until there are enough whole days in the last seven, or our app does not know yet what the body burns */
export function forecastOf(data: Data): Forecast | null {
  const week = deficitsOf(data);
  const tally = tallyOf(data);
  if (!week || !tally || week.count < ENOUGH) return null;
  const weight = steadyWeight(data);
  if (!weight) return null;
  const { today, settings: { target: { weight: target } } } = data;
  const aim = aimOfPlan(data);
  const whole = week.days.filter(({ is }) => is === 'whole');
  const ate = whole.reduce((sum, { eaten }) => sum + eaten, 0) / whole.length;
  const burned = whole.reduce((sum, one) => sum + one.burned, 0) / whole.length;
  const daily = -week.kcal / week.count / KCAL_PER_KG;

  const first = dayStart(moveDay(today, AHEAD));
  const date = new Date(first.getFullYear(), first.getMonth() + (first.getDate() > 1 ? 1 : 0), 1);
  const days = Math.round((date.getTime() - dayStart(today).getTime()) / 86_400_000);
  const change = daily * days;
  const say = (way: Way, more: Partial<Forecast> = {}): Forecast => ({ way, kilos: halves(weight + change), change: halves(Math.abs(change)), date: dated(date), target, days: week.count, ...more });

  if (judge(ate, { ...tally.burned, all: burned }, aim) === 'little' && aim <= 0 && ate < tally.burned.rest) return say('starving');
  if (aim && Math.sign(change) === aim && Math.abs(change) >= Math.abs(target - weight)) {
    const until = Math.max(1, Math.round((target - weight) / daily));
    return say('there', { kilos: target, change: halves(Math.abs(target - weight)), date: dated(dayStart(moveDay(today, until))) });
  }
  const none = Math.abs(change) < STILL;
  if (!aim) return say(none ? 'same' : change > 0 ? 'more' : 'less');
  if (none) return say('stuck');
  if (aim < 0) return say(change < 0 ? 'down' : 'fatter');
  return say(change > 0 ? 'up' : 'thinner');
}
const dated = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** {kg}: the weight then. {date}: the day. {by}: how much it changes. {to}: the target. */
export const LINES: Record<Way, string[]> = {
  down: [
    'If you keep eating like this week, you’ll be at {kg} kg by {date}.',
    'By {date} there will be {by} kg less of you. Nobody will miss them.',
    'Keep this up, and the scales say {kg} kg on {date}.',
    '{by} kg are packing their bags. They leave before {date}.',
    'Same plates, same steps, and {date} finds you at {kg} kg.',
    'Your belt gets a new favourite hole: {kg} kg by {date}.',
    'Carry on like this, and on {date} your old clothes get a second chance. {kg} kg.',
    'This week was the recipe. Repeat it until {date}, and you weigh {kg} kg.',
    'The road goes down, and that is good news: {kg} kg by {date}.',
    'Imagine putting down a bag of {by} kg. That is you on {date}.',
    'Boring weeks like this one make exciting scales. {kg} kg by {date}.',
    'On {date} your knees will thank you for {by} kg less.',
    'Nothing fancy needed. Just this week again, and again: {kg} kg by {date}.',
    'Your future self is already waiting at {kg} kg. You meet on {date}.',
  ],
  up: [
    'If you keep eating like this week, you’ll be at {kg} kg by {date}.',
    'By {date} there will be {by} kg more of you. Take them to the gym.',
    'The plates are working: {kg} kg on {date}.',
    'Keep feeding the machine, and it weighs {kg} kg by {date}.',
    'Your shirts should be warned: {by} kg more by {date}.',
    'Eat like this, lift like this, and {date} finds you at {kg} kg.',
    'Slow and solid: {kg} kg by {date}.',
    'This week was the recipe for {by} kg more by {date}.',
  ],
  there: [
    'Keep this week going, and you reach your {to} kg around {date}.',
    'Your target has a date: {to} kg around {date}. Dress nicely.',
    'Like this, the last kilo falls around {date}. Then it is {to} kg.',
    'Circle {date} in the calendar. {to} kg is waiting there.',
    'The finish line is in sight: {to} kg around {date}.',
    'You and {to} kg have a meeting around {date}. Do not be late.',
    'A few more weeks like this one, and around {date} the target is history.',
    'Around {date} you can stop counting down. {to} kg, done.',
  ],
  stuck: [
    'If every week is like this one, {date} looks exactly like today.',
    'You are eating what you burn. By {date} nothing will have happened.',
    'Your weight is parked. At this pace it is still here on {date}.',
    'Neither up nor down. {date} comes, and the scales yawn.',
    'Your plan is moving. Your weight is not: about {kg} kg on {date} too.',
    'Standing still is not falling, but {to} kg will not come to you.',
    'A little change every day, or the same number on {date}.',
    'The scales have nothing to report until {date}. Give them something.',
  ],
  fatter: [
    'If you keep eating like this week, you’ll be at {kg} kg by {date}. That is the wrong way.',
    'By {date} there will be {by} kg more of you. That was not the plan.',
    'You wanted {to} kg. This week leads to {kg} kg by {date}.',
    'Turn around at the next plate: {kg} kg ahead on {date}.',
    'The plan says down, this week says up. {date}: {kg} kg.',
    'At this pace {date} brings {by} kg you did not order.',
    'Your target is behind you, and you are walking away from it. {kg} kg by {date}.',
    'Every week like this one costs you. The bill comes on {date}: {by} kg.',
  ],
  thinner: [
    'You want to gain, and this week leads to {kg} kg by {date}. Eat more.',
    'By {date} there will be {by} kg less of you. That is the wrong way.',
    'Muscles need bricks. Like this you are at {kg} kg by {date}.',
    'You wanted {to} kg. Your plates want {kg} kg by {date}.',
    'A second helping is not a crime. Without it: {kg} kg on {date}.',
  ],
  same: [
    'If you keep eating like this week, {date} looks just like today.',
    'You eat what you burn. Your weight stays, and so do your trousers.',
    'In balance. {date} can come: still about {kg} kg.',
    'Nothing up, nothing down. That is what balance looks like.',
    'Your scales are bored, and that is a compliment.',
  ],
  more: [
    'If you keep eating like this week, you’ll be at {kg} kg by {date}.',
    'By {date} there will be about {by} kg more of you.',
    'A little more in than out: about {kg} kg by {date}.',
    'The scales are slowly climbing. {kg} kg by {date}, if nothing changes.',
  ],
  less: [
    'If you keep eating like this week, you’ll be at {kg} kg by {date}.',
    'By {date} there will be about {by} kg less of you.',
    'A little less in than out: about {kg} kg by {date}.',
    'The scales are slowly sinking. {kg} kg by {date}, if nothing changes.',
  ],
  starving: [
    'There is no forecast for this week: nobody should go on eating so little.',
    'Like this you lose muscle and mood before you lose fat. Eat more.',
    'This pace is not brave, it is too fast. Your body needs more food.',
    'You are not getting lighter like this, you are getting weaker. Eat.',
    'The quickest way down is not the one that lasts. Put more on the plate.',
  ],
};
/** Said without mercy, for whoever wants it like this and wants to lose weight */
export const MERCILESS: Partial<Record<Way, string[]>> = {
  fatter: [
    'If you go on like this, you’ll be at {kg} kg by {date}, and the belly walks in first.',
    'By {date} you will be {by} kg fatter. Tell the tailor now, he needs time.',
    'You wanted {to} kg. Your belly has other plans: {kg} kg by {date}.',
    'Keep it up, and on {date} your wedding photo needs a wide lens. {kg} kg.',
    '{by} kg more by {date}. Do you want to be carried over the doorstep, or the doorstep over you?',
    'At this pace you do not grow old, you grow round. {kg} kg by {date}.',
    'Your trousers will resign before {date}. {by} kg more.',
  ],
  stuck: [
    'Your belly likes it here. At this pace it is still with you on {date}.',
    'All that counting, and on {date} the same belly. Change something.',
    'Your weight is parked, and the belly has the keys.',
    'You are not losing weight, you are just thinking about it. {date} will look like today.',
  ],
};

/** The same words all day long, and others tomorrow */
export function wordsOf(forecast: Forecast, day: string, brutal: boolean): string {
  const { way, kilos, change, date, target } = forecast;
  const own = (brutal && MERCILESS[way]) || LINES[way];
  const at = dayStart(day);
  const count = Math.round(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86_400_000);
  return own[count % own.length].replaceAll('{kg}', String(kilos)).replaceAll('{by}', String(change)).replaceAll('{date}', date).replaceAll('{to}', String(target));
}
