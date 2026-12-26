// What the weather page shows of one moment, and the six pages in their order

export const PAGES = ['Temperature', 'Precipitation', 'Sun', 'Clouds', 'Air', 'Moon'] as const;
export type Page = (typeof PAGES)[number];

/** An hour, or a whole day. Null: the service does not say. */
export type Moment = {
  /** Unix time in milliseconds */
  time: number;
  /** Of the weather service, see `skyWord` */
  code: number;
  dark: boolean;
  temperature: number;
  high: number;
  low: number;
  feels: number | null;
  humidity: number | null;
  dew: number | null;
  /** Millimetres in this hour, or on this day */
  rain: number;
  chance: number | null;
  cover: number;
  uv: number;
  sunrise: number;
  sunset: number;
  wind: number;
  gust: number | null;
  /** Where it comes from, in degrees from the north */
  from: number;
  visibility: number | null;
  pressure: number | null;
  aqi: number | null;
  pollen: number | null;
  /** 0 to 1, and whether there is more of it every night */
  moon: { lit: number; growing: boolean; rise: number | null; set: number | null; full: number; fresh: number };
};
/** `shift`: how much later than on the phone the clock of the place is, in milliseconds. Not there: not at all. */
export type Forecast = { shift?: number; place: string; hours: Moment[]; days: Moment[]; /** Millimetres an hour, every quarter of the next hour */ soon: number[] };

export const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86;
export const isStorm = (code: number) => code >= 95;
