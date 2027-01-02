// Water, every hour until the goal is reached. Whoever ignores it hears it less and less politely. Sums and words only, so that it can be tested without a phone.
import { dayStart } from './calc.ts';

/** The first one of a day and the last one, in minutes after midnight: one at night, then it is quiet until the morning */
const FIRST = 6 * 60;
const MIDNIGHT = 24 * 60;
const LAST = MIDNIGHT + 60;
const HOUR = 60;
/** So many come on a day when nobody drinks */
export const IN_A_DAY = (LAST - FIRST) / HOUR + 1;

/** Title and text. {left}: millilitres that are missing today. */
type Line = [title: string, body: string];
const KIND: Line[] = [
  ['Time for some water 💧', '{left} ml to go today.'],
  ['A glass of water?', 'Your body would say yes. {left} ml left.'],
  ['Water break 💧', 'Two minutes, one glass. {left} ml to go.'],
  ['Small sip, big plan', '{left} ml between you and your goal.'],
  ['Your bottle misses you', 'Go and say hello. {left} ml to go.'],
  ['Refill time 🚰', '{left} ml are still waiting for you.'],
  ['Drink something', 'Water, ideally. {left} ml left today.'],
];
const FIRM: Line[] = [
  ['That was not a suggestion 👀', 'An hour later, and still {left} ml to go.'],
  ['We asked nicely', 'Now we ask again. {left} ml.'],
  ['Still dry?', 'The tap is free and it is right there. {left} ml.'],
  ['You saw the last one', 'We know. {left} ml, please.'],
  ['Hello, it is water again', '{left} ml, and nobody else will drink them for you.'],
  ['One hour, no sip ⏳', 'That is how raisins start. {left} ml.'],
  ['Second call for water', 'There will be a third, and it is not polite. {left} ml.'],
];
/** One for every hour of a day, so that none comes twice */
const BRUTAL: Line[] = [
  ['You are ignoring us 🙄', 'Fine. You are also ignoring your kidneys. {left} ml.'],
  ['Congratulations, you are a raisin 🍇', 'Shrivelled, and proud of it. {left} ml.'],
  ['Your plants drink more than you 🪴', 'And they do not even have arms. {left} ml.'],
  ['A cactus called 🌵', 'It thinks you are overdoing it. {left} ml.'],
  ['You set this goal yourself', 'We only watch you fail at it. {left} ml.'],
  ['It is WATER', 'Not a marathon, not taxes. Lift glass, swallow. {left} ml.'],
  ['Embarrassing, really', 'Fish manage this all day long. {left} ml.'],
  ['Even the Sahara gets rain 🏜️', 'You get excuses. {left} ml.'],
  ['You swiped the last one away', 'Swiping burns nothing and wets nothing. {left} ml.'],
  ['Sponges are disappointed 🧽', 'A dry one is good for nothing. {left} ml.'],
  ['Lazy has a new record', 'You lost against a glass of water. {left} ml.'],
  ['Time for your phone, none for water', 'You are reading this. So you have hands. {left} ml.'],
  ['We have seen toast with more water 🍞', 'Dry, brown, and not even trying. {left} ml.'],
  ['Your excuses are liquid', 'Sadly you cannot drink them. {left} ml.'],
  ['Camels would be ashamed 🐪', 'And they have a good reason to wait. You do not. {left} ml.'],
  ['Still nothing? Wow.', 'The easiest goal of the day, and it is winning. {left} ml.'],
];

/** After midnight the day is over, and {left} is what it was short of */
const LATE: Line[] = [
  ['The day is over, the goal is not 🌙', 'You missed it by {left} ml. Drink before you sleep.'],
  ['Midnight report 🌚', 'You: dry. Missing: {left} ml.'],
  ['Awake, and still not drinking', 'The day ended {left} ml short. One glass, then bed.'],
  ['Not even by midnight', '{left} ml short. Your tap is open all night.'],
  ['You had the whole day ⏰', 'And you still came {left} ml short.'],
];

/** When they come on this day, and how often in a row they were ignored before. `drinks`: when something was drunk, in milliseconds. */
export function hoursOf(day: string, drinks: number[]): { minutes: number; ignored: number }[] {
  const last = drinks.length ? new Date(Math.max(...drinks)) : null;
  // The hour begins again with every drink
  const first = Math.max(FIRST, last ? last.getHours() * 60 + last.getMinutes() + HOUR : 0);
  const all: { minutes: number; ignored: number }[] = [];
  for (let minutes = first; minutes <= LAST; minutes += HOUR) all.push({ minutes, ignored: all.length });
  return all;
}

export function thirstWords(day: string, minutes: number, ignored: number, left: number): { title: string; body: string } {
  const own = minutes >= MIDNIGHT ? LATE : ignored === 0 ? KIND : ignored === 1 ? FIRM : BRUTAL;
  const at = dayStart(day);
  const count = Math.round(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86_400_000);
  const [title, body] = own[(count * 5 + Math.floor(minutes / HOUR)) % own.length];
  return { title, body: body.replace('{left}', Math.round(left).toLocaleString('en')) };
}
