// What the charts show, for a day, a week, a month or a year
import { span } from './activities';
import { average, dayStart, hoursStood, lastDays, sum } from './calc';
import { minutesOf, sleepOf, watchless, type Data } from './data';
import { color } from './theme';
import { byPhone } from './trio';

export const PERIODS = ['Day', 'Week', 'Month', 'Year'] as const;
export type Period = (typeof PERIODS)[number];

export const METRICS = {
  Steps: { unit: '', goal: 'steps', tint: color.green, dim: '#1c6b40' },
  Calories: { unit: ' kcal', goal: 'move', tint: color.red, dim: '#7a1c1c' },
  Distance: { unit: ' m', goal: null, tint: color.orange, dim: color.orange },
  Water: { unit: ' ml', goal: 'water', tint: color.blue, dim: '#124a86' },
  Sleep: { unit: '', goal: 'sleep', tint: color.purple, dim: '#3b3480' },
  Heart: { unit: ' bpm', goal: null, tint: color.red, dim: color.red },
  /** What was eaten. `Calories` are those that were burned. */
  Food: { unit: ' kcal', goal: null, tint: color.orange, dim: color.orange },
  Stand: { unit: ' h', goal: 'stand', tint: color.blue, dim: '#124a86' },
} as const;
export type Metric = keyof typeof METRICS;

export const show = (value: number, metric: Metric) =>
  metric === 'Sleep' ? span(value) : `${value.toLocaleString('en')}${METRICS[metric].unit}`;

/** `day` or `month`: the first day the bar stands for */
export type Bar = { label: string; name: string; value: number | null; goal: number };

/** Minutes for sleep, hours for standing */
export function valueOf(data: Data, day: string, metric: Metric): number | null {
  if (metric === 'Water') return sum(data.water.filter((glass) => glass.day === day).map((glass) => glass.ml));
  if (metric === 'Sleep') return sum(sleepOf(data, day).map((night) => night.asleep));
  if (metric === 'Food') return sum(data.food.filter((item) => item.day === day).map((item) => item.calories));
  const field = ({ Steps: 'steps', Calories: 'calories', Distance: 'distance', Heart: 'heart', Stand: 'stand' } as const)[metric];
  return data.days[day]?.[field] ?? null;
}

export function goalOf(data: Data, day: string, metric: Metric) {
  const { goal } = METRICS[metric];
  if (goal === 'sleep') return data.settings.sleep * 60;
  // Without a watch there is no goal for moving, see trio.ts
  return !goal || (goal === 'move' && byPhone(data.settings)) ? 0 : goal === 'water' ? data.settings.water : (data.days[day]?.goals[goal] ?? 0);
}

const two = (hour: number) => String(hour).padStart(2, '0');

function hoursOf(data: Data, day: string, metric: Metric): (number | null)[] {
  if (metric === 'Stand') return hoursStood(minutesOf(day), watchless(data.settings));
  if (metric === 'Water') {
    const drunk = data.water.filter((glass) => glass.day === day);
    return Array.from({ length: 24 }, (_, hour) => sum(drunk.filter((glass) => new Date(glass.time).getHours() === hour).map((glass) => glass.ml)));
  }
  if (metric === 'Food') {
    const eaten = data.food.filter((item) => item.day === day);
    return Array.from({ length: 24 }, (_, hour) => sum(eaten.filter((item) => new Date(item.time).getHours() === hour).map((item) => item.calories)));
  }
  const column = { Steps: 1, Calories: 2, Distance: 3, Heart: 4, Sleep: 0 }[metric];
  if (!column) return Array(24).fill(null);
  const minutes = minutesOf(day);
  const values = Array.from({ length: 24 }, (_, hour) => {
    const own = minutes.filter((minute) => Math.floor(minute[0] / 60) === hour).map((minute) => minute[column]);
    return metric === 'Heart' ? average(own.map((value) => value || null)) : sum(own);
  });
  // The watch counts the calories of a minute in another unit than those of the day
  const [whole, parts] = [data.days[day]?.calories, sum(values)];
  return metric === 'Calories' && whole && parts ? values.map((value) => value && Math.round((value * whole) / parts)) : values;
}

/** The bars of the period that ends on this day */
export function barsOf(data: Data, period: Period, end: string, metric: Metric): Bar[] {
  if (period === 'Day')
    return hoursOf(data, end, metric).map((value, hour) => ({
      label: hour % 6 === 0 ? String(hour) : '',
      name: `${two(hour)}:00 – ${two(hour + 1)}:00`,
      goal: 0,
      value,
    }));
  if (period === 'Year') {
    const [year, month] = end.split('-').map(Number);
    return Array.from({ length: 12 }, (_, index) => {
      const first = new Date(year, month - 12 + index, 1);
      const start = `${first.getFullYear()}-${two(first.getMonth() + 1)}`;
      const days = Array.from({ length: 31 }, (_, date) => `${start}-${two(date + 1)}`);
      return {
        label: first.toLocaleDateString('en', { month: 'narrow' }),
        name: `${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}, a day`,
        goal: 0,
        value: average(days.map((id) => valueOf(data, id, metric))),
      };
    });
  }
  return lastDays(end, period === 'Week' ? 7 : 30).map((id, index) => ({
    label: period === 'Week' ? dayStart(id).toLocaleDateString('en', { weekday: 'narrow' }) : index % 7 === 1 ? String(dayStart(id).getDate()) : '',
    name: dayStart(id).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    goal: goalOf(data, id, metric),
    value: valueOf(data, id, metric),
  }));
}
