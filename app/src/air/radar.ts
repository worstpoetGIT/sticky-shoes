// Whether it rains right now, as the radar sees it (rainviewer.com). A picture shows half a country, so the radar does not
// learn where someone is. Sums only: who fetches the picture and reads its dots is in ../weatherFrom.ts.

/** The closest one can look, and how many dots a picture has across */
const ZOOM = 7;
export const ACROSS = 512;
/** A dot is about 400 metres in Ireland: two kilometres around */
export const AROUND = 4;
/** Older than this the rain may be over */
const YOUNG = 25 * 60;

export const LIST = 'https://api.rainviewer.com/public/weather-maps.json';

/** Which picture shows a place, and where on it the square around it begins */
export function spotOn(lat: number, lon: number) {
  const wide = 2 ** ZOOM;
  const x = ((lon + 180) / 360) * wide;
  const y = ((1 - Math.asinh(Math.tan((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)) / Math.PI) / 2) * wide;
  const inside = (part: number) => Math.max(0, Math.min(ACROSS - 2 * AROUND - 1, Math.floor(part * ACROSS) - AROUND));
  return { column: Math.floor(x), row: Math.floor(y), left: inside(x % 1), top: inside(y % 1) };
}

/** The newest picture, and when it was taken. Null when there is none that is young enough. */
export function newest(list: unknown, now: number): { time: number; address: (lat: number, lon: number) => string } | null {
  const { host, radar } = (list ?? {}) as { host?: string; radar?: { past?: { time: number; path: string }[] } };
  const last = radar?.past?.[radar.past.length - 1];
  if (!host || !last || now - last.time > YOUNG) return null;
  return {
    time: last.time,
    address: (lat, lon) => {
      const { column, row } = spotOn(lat, lon);
      return `${host}${last.path}/${ACROSS}/${ZOOM}/${column}/${row}/2/0_0.png`;
    },
  };
}

/** `dots`: red, green, blue and how solid, of the square. It rains when a quarter of them are coloured: a single one is a bird. */
export function isRain(dots: ArrayLike<number>): boolean {
  let wet = 0;
  for (let index = 3; index < dots.length; index += 4) wet += Number(dots[index] > 0);
  return wet * 4 >= dots.length / 4 && dots.length > 0;
}
