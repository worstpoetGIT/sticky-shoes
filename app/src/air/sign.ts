// Which of our weather signs belongs to an hour
import { isSnow, isStorm, type Moment } from './sky.ts';

export type Sign = 'sun' | 'moon' | 'some' | 'some night' | 'cloud' | 'shower' | 'shower night' | 'rain' | 'snow' | 'storm' | 'fog' | 'wind' | 'warm';

export function signOf({ code, dark }: Pick<Moment, 'code' | 'dark'>): Sign {
  if (code <= 1) return dark ? 'moon' : 'sun';
  if (code === 2) return dark ? 'some night' : 'some';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 80 && code <= 82) return dark ? 'shower night' : 'shower';
  return isStorm(code) ? 'storm' : isSnow(code) ? 'snow' : code === 3 ? 'cloud' : 'rain';
}
