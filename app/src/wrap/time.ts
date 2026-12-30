// When what moves how far in the wrap. Sums only, so that they can be tested without a phone.

export type Figure = 'walk' | 'sleep' | 'steps' | 'heart' | 'gym' | 'water' | 'finish';
export type Slide = 'open' | Figure;

/** Pictures a second in the clips of the figures */
export const RATE = 60;
export const secondsOf = (slide: Slide) => {
  'worklet';
  return slide === 'open' ? 5 : 7;
};
/** One slide pushes the last one up */
export const PUSH = 0.55;

export const clamp = (value: number, low = 0, high = 1) => {
  'worklet';
  return Math.min(high, Math.max(low, value));
};
export const lerp = (a: number, b: number, part: number) => {
  'worklet';
  return a + (b - a) * part;
};
export const seg = (t: number, from: number, to: number) => {
  'worklet';
  return Math.min(1, Math.max(0, (t - from) / (to - from)));
};
/** Fast first */
export const out = (part: number) => {
  'worklet';
  return 1 - (1 - part) ** 3;
};
export const inOut = (part: number) => {
  'worklet';
  return part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
};

/** Which picture of a clip it is now. A hair is added: 0.1 * 60 can come out as 5.9999, and then one is shown twice and the next left out. */
export const pictureAt = (t: number) => {
  'worklet';
  return Math.max(0, Math.floor(t * RATE + 0.01));
};

/**
 * Nobody ever stands still: full speed, gently slower, and then slow motion until the slide is gone. The clips were drawn with the same
 * numbers, so the ground goes exactly as far as the feet. When it begins, when the slow motion is reached, how long the slowing takes, its speed.
 */
const FLOW = {
  walk: [0.1, 3.6, 0.9, 0.016255],
  steps: [0.1, 3.333333, 0.9, 0.015123],
  water: [0.1, 2.6, 0.9, 0.018148],
  heart: [0, 4.9, 1, 0.07],
} as const;
export function ownTime(name: keyof typeof FLOW, t: number) {
  'worklet';
  const [start, reached, slowing, speed] = FLOW[name];
  const x = Math.max(0, t - start);
  const full = reached - (slowing * (1 + speed)) / 2;
  const y = x - full;
  return y <= 0 ? x : y < slowing ? full + y - ((1 - speed) * y * y) / (2 * slowing) : reached + speed * (y - slowing);
}
/** How much of the four steps is done. Past 1 it goes on in slow motion. */
export const pace = (name: 'walk' | 'steps' | 'water', t: number) => {
  'worklet';
  return ownTime(name, t) / FLOW[name][1];
};

/** How often the rings go round until the last moment of the wrap, each a little after the one before */
export const LAPS = 6;
export const lapsAt = (ring: number, t: number) => {
  'worklet';
  const p = clamp((t - 0.9 - ring * 0.1) / (6.06 - ring * 0.1)) * LAPS;
  const whole = Math.floor(p);
  return p - 0.09 * Math.sin(2 * Math.PI * (p - whole));
};
