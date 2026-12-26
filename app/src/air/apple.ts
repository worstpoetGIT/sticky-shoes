// The weather from Apple. The iPhone asks for it itself, see AppleWeather.swift, and hands over plain numbers.
import type { DaySpell, Piece, Sky, Spell, Told } from './spells.ts';

/** Fields are called the same as in AppleWeather.swift */
export type AppleHour = Omit<Spell, 'sky'> & { word: string };
export type AppleDay = Omit<DaySpell, 'sky'> & { word: string };
export type AppleTold = { offset: number; now: AppleHour; hours: AppleHour[]; days: AppleDay[]; pieces: Piece[]; legal: string };

const WORDS: Record<string, number> = {
  clear: 0, hot: 0, frigid: 0, mostlyClear: 1, partlyCloudy: 2, mostlyCloudy: 3, cloudy: 3, foggy: 45, haze: 45, smoky: 45,
  drizzle: 51, freezingDrizzle: 56, rain: 63, heavyRain: 65, freezingRain: 66, sunShowers: 80, hail: 81,
  flurries: 71, sunFlurries: 85, snow: 73, sleet: 71, wintryMix: 71, blowingSnow: 73, heavySnow: 75, blizzard: 75,
  isolatedThunderstorms: 95, scatteredThunderstorms: 95, thunderstorms: 95, strongStorms: 95, tropicalStorm: 95, hurricane: 95,
};
const MAYBE = new Set(['isolatedThunderstorms', 'scatteredThunderstorms']);
/** breezy, windy and blowingDust say nothing about the sky: then the clouds decide */
const skyOf = (word: string): Sky => ({ code: WORDS[word] ?? null, ...(MAYBE.has(word) && { maybe: true as const }) });

export function fromApple({ offset, now, hours, days, pieces }: AppleTold, time: number): Told {
  const spell = ({ word, ...rest }: AppleHour): Spell => ({ ...rest, sky: skyOf(word) });
  return { source: 'Apple Weather', at: time, offset, now: { ...spell(now), time }, hours: hours.map(spell), days: days.map(({ word, ...rest }) => ({ ...rest, sky: skyOf(word) })), pieces };
}
