// What the widgets show. Sums only, so that it can be tested without a phone. The other side is WidgetStore.swift.
import { goalsFor } from './calc.ts';
import type { Data } from './data';
import { apart } from './naps.ts';

const part = (value: number | null | undefined, goal: number) => (value && goal ? value / goal : 0);

export function shownOf({ today, days, sleep, water, settings }: Data) {
  const day = days[today];
  const goals = goalsFor(today, settings.goals, settings.gymDays);
  const nights = apart(sleep.filter((night) => night.day === today)).nights;
  const longest = nights.reduce<(typeof nights)[number] | null>((a, b) => (a && a.asleep >= b.asleep ? a : b), null);
  return {
    day: today,
    steps: day?.steps ?? null,
    metres: day?.distance ?? null,
    rings: [part(day?.calories, goals.move), part(day?.exercise, goals.exercise), part(day?.stand, goals.stand)],
    sleep: longest && {
      minutes: Math.round(nights.reduce((total, night) => total + night.asleep, 0)),
      start: longest.start,
      end: longest.end,
      score: longest.score || null,
    },
    drinks: water.filter((glass) => glass.day === today).map(({ id, ml, time }) => ({ id, ml: Math.round(ml), time: time / 1000 })),
    goal: Math.round(settings.water),
    bottle: Math.round(settings.bottle),
  };
}
