// How a page fits on a picture of 9:16. Sums only, so that it can be tested without a phone.

/** Around everything, and between the cards */
export const EDGE = 24;
export const GAP = 10;
/** The cards are as wide as on an iPhone, and get wider only when the page is too long */
const NARROWEST = 540;
/** The path of a workout is never smaller than this */
const ART = 260;
export const COLUMNS = 3;

export type Fit = { width: number; height: number; art: number };

/** Exactly 9:16, whatever the width */
const sheet = (width: number) => {
  const part = Math.ceil(width / 9);
  return { width: part * 9, height: part * 16 };
};

/** `rest` is how high everything is without the path. The path gets the room that is left. */
export function fit(rest: number, withArt: boolean, before = NARROWEST): Fit {
  const needed = rest + 2 * EDGE + (withArt ? ART : 0);
  const size = sheet(Math.max(before, (needed * 9) / 16));
  const room = size.height - 2 * EDGE - rest;
  return { ...size, art: withArt ? Math.floor(Math.min(size.width - 2 * EDGE, Math.max(ART, room))) : 0 };
}

export const cellOf = (width: number) => Math.floor((width - 2 * EDGE - (COLUMNS - 1) * GAP) / COLUMNS);
