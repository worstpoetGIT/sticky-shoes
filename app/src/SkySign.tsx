import Svg, { Path } from 'react-native-svg';
import type { Sign } from './sky';
import { PATHS, type Line } from './signPaths';

const SIGNS: Record<Sign, Line[]> = {
  sun: ['sun', 'rays'],
  moon: ['moon'],
  some: ['low', 'some', 'someRays'],
  'some night': ['low', 'someMoon'],
  cloud: ['cloud'],
  shower: ['mid', 'shower', 'showerRays', 'rainMid', 'rainMidLong'],
  'shower night': ['mid', 'showerMoon', 'rainMid', 'rainMidLong'],
  rain: ['high', 'rain', 'rainLong'],
  snow: ['high', 'flake', 'flakeSmall'],
  storm: ['open', 'bolt', 'boltBack', 'boltRain'],
  fog: ['high', 'fog', 'fogLow'],
};

/** The kind of weather in lines, on a square of 32 */
export const SkySign = ({ sign, size, tint }: { sign: Sign; size: number; tint: string }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke={tint} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    {SIGNS[sign].map((line) => <Path key={line} d={PATHS[line]} />)}
  </Svg>
);
