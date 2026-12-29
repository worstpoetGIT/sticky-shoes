// When the watch was last charged, and to how much. The watch only says how full it is: when that goes up, it is being charged.
// Sums only, so that it can be tested without a phone. Times in milliseconds.

/** `after`: the reading before it. Between the two the watch got there. */
export type Charged = { to: number; at: number; after: number };
/** `first`: the first reading there is. Without a charge since then, it was charged before that. */
export type Charge = { low: number; seen: number; up: boolean; last?: Charged; first?: number };

/** A battery that gets warm may show one percent more without a charger */
const REAL = 2;
/** Read less than this long apart, the time is as good as exact */
const CLOSE = 30 * 60_000;

/** What is known after the watch said `level` at `at` */
export function chargeOf(old: Charge | null, level: number, at: number): Charge {
  if (!old) return { low: level, seen: at, up: false, first: at };
  if (!old.first) return chargeOf({ ...old, first: old.seen }, level, at);
  const last = { to: level, at, after: old.seen };
  if (old.up && old.last) {
    if (level > old.last.to) return { ...old, seen: at, last };
    // Still on the charger, or just taken off it
    return level === old.last.to ? { ...old, seen: at } : { low: level, seen: at, up: false, last: old.last, first: old.first };
  }
  if (level >= old.low + REAL) return { low: old.low, seen: at, up: true, last, first: old.first };
  return { ...old, low: Math.min(old.low, level), seen: at };
}

const clock = (time: number) => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function dayOf(time: number, now: number) {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return new Date(time).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "100% today at 14:20". Charged where our app did not see it, only what is sure: "At least 90%, today 08:10 to 14:20" */
export function sayCharged(charge: Charge | null, now: number): string {
  const last = charge?.last;
  if (!last) return charge ? `before ${dayOf(charge.first ?? charge.seen, now)} ${clock(charge.first ?? charge.seen)}` : 'after the next charge';
  const { to, at, after } = last;
  if (at - after <= CLOSE) return `${to}% ${dayOf(at, now)} at ${clock(at)}`;
  const [from, until] = [dayOf(after, now), dayOf(at, now)];
  return `${to === 100 ? '100%' : `At least ${to}%`}, ${from} ${clock(after)} to ${from === until ? '' : `${until} `}${clock(at)}`;
}

/** Only the time, for next to the battery: "Charged 08:55", "Charged Sun 22:10". "by": our app did not see it, but by then it was. "before": not since our app reads this watch. */
export function chargedAt(charge: Charge | null, now: number): string {
  if (!charge) return '';
  const { last, first = charge.seen } = charge;
  const at = last?.at ?? first;
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  const day = days === 0 ? '' : `${new Date(at).toLocaleDateString('en-GB', days < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })} `;
  return `Charged ${!last ? 'before ' : at - last.after <= CLOSE ? '' : 'by '}${day}${clock(at)}`;
}
