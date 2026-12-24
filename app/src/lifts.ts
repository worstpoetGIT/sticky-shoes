// Sets of strength training. Sums only, so that it can be tested without a phone.

/** Kilos on the bar, 0 for one's own body alone, how many times, and when it was done */
export type LiftSet = { exercise: string; kg: number; reps: number; time: number };
/** All sets of one day */
export type Lifts = { day: string; sets: LiftSet[] };

export const EXERCISES = [
  'Bench press', 'Incline bench press', 'Dumbbell press', 'Shoulder press', 'Push-up', 'Dip', 'Chest fly', 'Lateral raise',
  'Triceps pushdown', 'Pull-up', 'Lat pulldown', 'Seated row', 'Barbell row', 'Dumbbell row', 'Face pull', 'Biceps curl',
  'Hammer curl', 'Squat', 'Front squat', 'Leg press', 'Leg extension', 'Leg curl', 'Lunge', 'Bulgarian split squat', 'Deadlift',
  'Romanian deadlift', 'Hip thrust', 'Calf raise', 'Shrug', 'Plank', 'Crunch', 'Leg raise', 'Cable crunch',
];

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The ones done before, the newest first */
export const doneBefore = (lifts: Lifts[]): string[] => {
  const names = new Map<string, string>();
  for (const { sets } of [...lifts].sort((a, b) => (a.day < b.day ? 1 : -1)))
    for (const { exercise } of [...sets].reverse()) if (!names.has(exercise.toLowerCase())) names.set(exercise.toLowerCase(), exercise);
  return [...names.values()];
};

/** Every word typed has to be in the name. One's own exercises come first. */
export function findExercise(typed: string, lifts: Lifts[], most = 6): string[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const own = doneBefore(lifts);
  return [...own, ...EXERCISES.filter((name) => !own.some((other) => same(name, other)))]
    .filter((name) => words.every((word) => name.toLowerCase().includes(word)))
    .slice(0, most);
}

export const setsOf = (sets: LiftSet[], exercise: string) => sets.filter((set) => same(set.exercise, exercise));

/** The last day before this one with this exercise */
export function lastTime(lifts: Lifts[], exercise: string, before: string): Lifts | null {
  const days = lifts.filter(({ day, sets }) => day < before && setsOf(sets, exercise).length).sort((a, b) => (a.day < b.day ? -1 : 1));
  const last = days[days.length - 1];
  return last ? { day: last.day, sets: setsOf(last.sets, exercise) } : null;
}

const heavier = (a: LiftSet, b: LiftSet) => a.kg - b.kg || a.reps - b.reps;
/** The heaviest set, and of those the one with the most times */
export const bestOf = (sets: LiftSet[]): LiftSet | null => sets.reduce<LiftSet | null>((best, set) => (best && heavier(set, best) <= 0 ? best : set), null);

/** All kilos that were moved. One's own body is not in it. */
export const volumeOf = (sets: LiftSet[]) => Math.round(sets.reduce((sum, { kg, reps }) => sum + kg * reps, 0));

export const setText = ({ kg, reps }: Pick<LiftSet, 'kg' | 'reps'>) => (kg ? `${kg} kg × ${reps}` : `${reps} times`);

/** The best set of these days against the last time. Null: nothing to compare with. */
export function against(now: LiftSet[], before: LiftSet[]): 'stronger' | 'same' | 'less' | null {
  const [a, b] = [bestOf(now), bestOf(before)];
  if (!a || !b) return null;
  const by = heavier(a, b);
  return by > 0 ? 'stronger' : by < 0 ? 'less' : 'same';
}

/** Exercises with a better set in these days than on any day before them */
export function records(lifts: Lifts[], from: string, to: string): LiftSet[] {
  const [own, older] = [lifts.filter(({ day }) => day >= from && day <= to), lifts.filter(({ day }) => day < from)].map((list) => list.flatMap(({ sets }) => sets));
  return [...new Set(own.map(({ exercise }) => exercise.toLowerCase()))].flatMap((name) => {
    const [now, before] = [bestOf(setsOf(own, name))!, bestOf(setsOf(older, name))];
    return before && heavier(now, before) > 0 ? now : [];
  });
}
