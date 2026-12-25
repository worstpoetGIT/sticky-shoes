// What to say about the way ahead. Where to go is worked out in core/src/lead.rs.

/** `bearing`: where to go now, in degrees from north. `turn` and `lost` are in metres. `left`: metres to the end. */
export type Lead = {
  planned: boolean;
  waiting?: true;
  left?: number;
  lost?: number;
  bearing?: number | null;
  turn?: [number, 'left' | 'right' | 'back'] | null;
};
export type Sign = 'left' | 'right' | 'back' | 'straight' | 'lost' | 'there';
/** `far` is written big, `then` under it */
export type Said = { far: string; then: string; sign: Sign };

/** So close to a turn, it is now */
const NOW = 12;
const THERE = 15;

export const distance = (metres: number) =>
  metres >= 995 ? `${(metres / 1000).toFixed(1)} km` : `${metres >= 95 ? Math.round(metres / 10) * 10 : Math.max(5, Math.round(metres / 5) * 5)} m`;

/** Null: nothing is planned */
export function say(lead: Lead | undefined): Said | null {
  if (!lead || lead.planned === false) return null;
  const { waiting, left = 0, lost, turn } = lead;
  if (waiting) return { far: '', then: 'Waiting for GPS…', sign: 'straight' };
  if (lost !== undefined) return { far: distance(lost), then: 'back to your route', sign: 'lost' };
  if (left <= THERE) return { far: 'You are there', then: '', sign: 'there' };
  if (!turn) return { far: distance(left), then: 'then you are there', sign: 'straight' };
  const [metres, side] = turn;
  const what = side === 'back' ? 'turn around' : `turn ${side}`;
  return metres <= NOW ? { far: 'Now', then: what, sign: side } : { far: distance(metres), then: `then ${what}`, sign: side };
}

/** The same direction as `to`, written so that the arrow takes the short way round from `from` */
export function shortWay(from: number, to: number) {
  'worklet';
  return from + ((((to - from + 180) % 360) + 360) % 360) - 180;
}

/** Metres before a turn at which the phone taps */
const TAP = 30;
/** Taps once before every turn, and once when the route was left */
export function tapper() {
  let armed = true;
  let off = false;
  return (lead: Lead): 'turn' | 'lost' | null => {
    const lost = lead.lost !== undefined;
    if (lost !== off) {
      off = lost;
      if (lost) return 'lost';
    }
    const metres = lost ? undefined : lead.turn?.[0];
    if (metres === undefined || metres > TAP + 15) armed = true;
    else if (armed && metres <= TAP) {
      armed = false;
      return 'turn';
    }
    return null;
  };
}
