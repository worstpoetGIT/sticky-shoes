import Svg, { Circle, Path } from 'react-native-svg';
import { color } from './theme';

const point = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return `${(16 + radius * Math.sin(angle)).toFixed(2)} ${(16 - radius * Math.cos(angle)).toFixed(2)}`;
};
// Three quarters of a circle, open at the bottom, like the rings on the watch
const arc = (radius: number) => `M${point(radius, 225)}A${radius} ${radius} 0 1 1 ${point(radius, 135)}`;

const gear = `M${Array.from({ length: 8 }, (_, tooth) =>
  [
    [-13, 7.6],
    [-8.5, 10.4],
    [8.5, 10.4],
    [13, 7.6],
  ].map(([turn, radius]) => {
    const angle = ((tooth * 45 + turn) * Math.PI) / 180;
    return `${(12 + radius * Math.sin(angle)).toFixed(2)} ${(12 - radius * Math.cos(angle)).toFixed(2)}`;
  }),
)
  .flat()
  .join('L')}Z`;

export const RingsIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 32 32" fill="none" strokeWidth={2.9} strokeLinecap="round">
    <Path d={arc(12.6)} stroke={color.red} />
    <Path d={arc(8.4)} stroke={color.yellow} />
    <Path d={arc(4.2)} stroke={color.blue} />
  </Svg>
);

export const ChartIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4.5 20.5V17M10 20.5V14.5M15.5 20.5V15.5M21 20.5V11.5" stroke={color.green} strokeWidth={3} />
    <Path d="M3 11.5L9 6.5L13 9.5L20 3.5M15.5 3H20.5V8" stroke={color.red} strokeWidth={2.2} />
  </Svg>
);

export const GearIcon = () => (
  <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={color.blue} strokeWidth={2.2} strokeLinejoin="round">
    <Path d={gear} />
    <Circle cx={12} cy={12} r={3.2} />
  </Svg>
);
