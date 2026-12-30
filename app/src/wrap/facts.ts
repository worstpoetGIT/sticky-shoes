// What the wrap tells, and only what there is. Sums only, so that they can be tested without a phone.
import { ACTIVITIES } from '../activities.ts';
import { dayStart, moveDay } from '../calc.ts';
import type { Data } from '../data';
import { LEAST_MINUTES, measured, yearOf } from '../insights.ts';

const MARATHON = 42.195;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export type Told =
  | { slide: 'open'; digits: [string, string]; line: string }
  | { slide: 'walk'; small: string; steps: number; stepsLine: string; time: string; timeLine: string; seal: string }
  | { slide: 'sleep'; small: string; minutes: number; seal: string }
  | { slide: 'steps'; small: string; steps: number; km: string; kmLine: string; seal: string }
  | { slide: 'heart'; small: string; beats: number; line: string }
  | { slide: 'gym'; small: string; time: string; count: string; countLine: string }
  | { slide: 'water'; small: string; litres: number }
  | { slide: 'finish'; small: string; facts: [string, string][] };

const date = (day: string) => dayStart(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }).toLowerCase();
const word = (count: number) => WORDS[count] ?? String(count);
const one = (value: number) => (Math.round(value * 10) / 10).toFixed(1);
const often = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${word(count)} times`);
/** 2 h 15, or 15 min */
export const long = (exact: number) => {
  const minutes = Math.round(exact);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60}` : `${minutes} min`;
};
/** 54.3k, and small ones as they are */
export const short = (value: number) => (value >= 10_000 ? `${(Math.round(value / 100) / 10).toFixed(1)}k` : Math.round(value).toLocaleString('en'));
/** 2.3 million, or 640,000 */
export const million = (value: number) => (value >= 1e6 ? `${one(value / 1e6)} million` : (Math.round(value / 1000) * 1000).toLocaleString('en'));

export function toldOf(data: Data, number: number): Told[] {
  const year = yearOf(data, number);
  const mine = <T extends { day: string }>(list: T[]) => list.filter(({ day }) => day.startsWith(`${number}-`) && day <= data.today);
  const did = mine(data.activity).filter(({ minutes }) => minutes >= LEAST_MINUTES);
  const seconds = (item: (typeof did)[number]) => item.seconds ?? item.minutes * 60;

  const hikes = did.filter(({ type }) => ACTIVITIES[type]?.shape === 'mountain').sort((a, b) => seconds(b) - seconds(a));
  const hike = hikes[0];
  const lifted = did.filter(({ type }) => type === 'strength');
  const first = Object.keys(data.days).filter((day) => day.startsWith(`${number}-`) && day <= data.today && measured(data, day)).sort()[0] ?? year.from;
  const since = date(first);
  const all: (Told | false | null | undefined | 0)[] = [
    { slide: 'open', digits: [String(number).slice(0, 2), String(number).slice(2)], line: year.from >= `${number}-12-01` ? 'this was december.' : 'this was your year.' },
    hike && {
      slide: 'walk', small: date(hike.day), steps: data.days[hike.day]?.steps ?? 0,
      stepsLine: year.best?.day === hike.day ? 'steps, your biggest day' : 'steps on that day',
      time: seconds(hike) >= 3600 ? `${Math.floor(seconds(hike) / 3600)}:${String(Math.floor((seconds(hike) % 3600) / 60)).padStart(2, '0')}` : `${Math.floor(seconds(hike) / 60)} min`,
      timeLine: seconds(hike) >= 3600 ? 'hours on the mountain' : 'on the mountain',
      seal: `made it to the top • ${date(hike.day)} • `,
    },
    year.sleep && {
      slide: 'sleep', small: hike && year.sleep.longest.day === moveDay(hike.day, 1) ? 'the night after' : 'your longest night', minutes: year.sleep.longest.asleep,
      seal: `do not disturb • ${date(year.sleep.longest.day)} • `,
    },
    year.steps > 0 && {
      slide: 'steps', small: `since ${since}`, steps: year.steps, km: `${one(year.km)} km`, ...marathons(year.km),
    },
    year.heart && {
      slide: 'heart', small: `${year.heart.average} beats a minute, on average`, beats: year.heart.beats, line: `heartbeats since ${since}, roughly`,
    },
    lifted.length > 0 && {
      slide: 'gym', small: often(lifted.length), time: long(lifted.reduce((sum, item) => sum + seconds(item), 0) / 60),
      count: String(lifted.length), countLine: lifted.length === 1 ? 'time in the gym' : 'times in the gym',
    },
    year.water && {
      slide: 'water', litres: year.water.ml / 1000,
      small: `${plural(Math.round(year.water.ml / (data.settings.bottle || 750)), 'bottle')} in ${plural(year.water.days, 'day')}`,
    },
    {
      slide: 'finish', small: `sticky shoes ${number}`,
      facts: [
        ...(year.steps > 0 ? [[short(year.steps), 'steps'] as [string, string]] : []),
        ...(year.rings > 0 ? [[plural(year.rings, 'day'), 'all rings closed'] as [string, string]] : []),
        ...(year.water ? [[`${one(year.water.ml / 1000)} l`, 'water'] as [string, string]] : []),
      ],
    },
  ];
  return all.filter((slide) => !!slide);
}

const plural = (count: number, what: string) => `${count} ${what}${count === 1 ? '' : 's'}`;

/** 42 km is one marathon, 60 km 1.4 of them, and 12 km none */
function marathons(km: number): { kmLine: string; seal: string } {
  const count = km / MARATHON;
  const whole = Math.round(count);
  const far = `${Math.floor(km)} kilometres`;
  if (count < 0.98) return { kmLine: 'on your own two feet', seal: `on foot • ${far} • ${far.length < 14 ? `${far} • ` : ''}` };
  const said = Math.abs(count - whole) < 0.05 ? `${word(whole)} marathon${whole === 1 ? '' : 's'}` : `${one(count)} marathons`;
  return { kmLine: `that is ${said}`, seal: `${said} • ${far} • ` };
}
