import Svg, { Circle, ClipPath, Ellipse, G, Path, Rect } from 'react-native-svg';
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
    <Path d={arc(8.4)} stroke={color.leaf} />
    <Path d={arc(4.2)} stroke={color.blue} />
  </Svg>
);

export const ChartIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4.5 20.5V17M10 20.5V14.5M15.5 20.5V15.5M21 20.5V11.5" stroke={color.green} strokeWidth={3} />
    <Path d="M3 11.5L9 6.5L13 9.5L20 3.5M15.5 3H20.5V8" stroke={color.red} strokeWidth={2.2} />
  </Svg>
);

const oval = (rx: number, ry: number) => `M${-rx} 0A${rx} ${ry} 0 1 1 ${rx} 0A${rx} ${ry} 0 1 1 ${-rx} 0Z`;

/** A target on legs with an arrow in it, after a picture. The same numbers are in Dock.swift. */
export const TargetIcon = () => (
  <Svg width={33} height={33} viewBox="34 36 282 282" fill="none" stroke="#f1c436" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round">
    <G transform="translate(181 180) rotate(4)">
      <Path d={oval(60, 87)} />
      <Path d={oval(43, 67) + oval(24, 42)} fill="#f1c436" fillRule="evenodd" stroke="none" />
      <Path d={oval(13, 22)} fill="#f1c436" stroke="none" />
    </G>
    <Path d="M190 93C234 92 263 128 262 180C261 232 226 268 176 267" />
    <Path d="M178 173L90 148M90 148L82 122L48 115L58 138L40 155L70 164L90 148M58 138L90 148" />
    <Path d="M150 266L140 290M199 268L209 310M232 256L248 286" strokeWidth={13} />
    <Path d="M113 62L131 81M190 42L192 68M277 61L260 81M310 120L281 127M283 187L310 191M273 242L300 259" />
  </Svg>
);

/** A bowl of rice, after a picture. The same numbers are in Dock.swift. */
export const FoodIcon = () => (
  <Svg width={33} height={33} viewBox="0 0 32 32" fill="none" stroke="#ae4512" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M2.7 16C2.8 19.6 3.5 22.6 4.9 24.3C9.2 27.3 21.8 27.7 26.2 25.3C28.6 22.4 29.7 17.2 29.4 12.9M2.7 16C9 19.6 20.5 19.6 29.4 12.9M2.7 16C1.6 13.7 2.1 11.2 4.1 10.6C4 8.8 5.7 7.6 7.4 7.9C8.1 6.1 10.1 5.2 11.7 5.8C12.9 3.9 15.4 3.6 16.9 4.8C18.5 3.9 20.6 4.5 21.3 6C23.2 5.7 24.8 6.9 25 8.4C27 8.3 28.3 9.7 27.9 11.2C28.9 11.4 29.4 12 29.4 12.9" strokeWidth={2.2} />
    <Path d="M7.4 11.6C6.9 12.4 6.8 13.2 7.1 14.1M11.2 9.4C11.9 8.8 12.6 8.6 13.5 8.6M11.4 12.6C11.5 13.7 12.1 14.5 13.1 14.9M17.2 8.8C18.2 8.8 19 9.1 19.7 9.7M16.6 12.3C16.8 13.4 17.5 14 18.6 14.1M22 12.9C22.7 12.6 23.2 12.1 23.4 11.3" strokeWidth={1.8} />
    <Path d="M9.4 27.4C13.4 27.9 17.6 27.9 21.4 27.4C21.5 28.3 21.5 29.2 21.3 30.1C17.5 30.9 13 30.9 9.6 30C9.3 29.2 9.3 28.2 9.4 27.4Z" fill="#ae4512" strokeWidth={1} />
  </Svg>
);

export const GearIcon = () => (
  <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={color.blue} strokeWidth={2.2} strokeLinejoin="round">
    <Path d={gear} />
    <Circle cx={12} cy={12} r={3.2} />
  </Svg>
);

const shapes = {
  scale: <Path d="M6 3.5H18A2.5 2.5 0 0 1 20.5 6V18A2.5 2.5 0 0 1 18 20.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5ZM7.5 10A5.2 5.2 0 0 1 16.5 10L14.5 12.5H9.5ZM12 12.5L13.5 9.2" />,
  steps: null,
  receipt: <Path d="M5.5 3H18.5V21L15.3 19L12 21L8.7 19L5.5 21ZM9 8H15M9 12.5H15" />,
  star: <Path d="M12 3l2.7 5.7 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.5 3 1.2-6.2L3.1 9.5l6.2-.8z" />,
  distance: <><Path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" /><Circle cx={12} cy={9} r={2.3} /></>,
  water: <Path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" />,
  sleep: <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  stand: <><Circle cx={12} cy={4.5} r={2} /><Path d="M4.5 10H19.5M12 10v5M12 15l-3.5 6M12 15l3.5 6" /></>,
  heart: <Path d="M12 20s-8-4.8-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.2 12 20 12 20z" />,
  bolt: <Path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />,
  oxygen: <><Circle cx={9.5} cy={11} r={5.5} /><Path d="M17 15.5a2 2 0 1 1 3.4 1.4L17 20.5h4" /></>,
  food: <Path d="M7 3v7M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21v-7h-3c0-6 1-10 3-11z" />,
  run: <><Circle cx={15} cy={4.5} r={1.8} /><Path d="M13 9l-3 5 4 3-1 5M10 14l-4 5M13 9l4 3 3-1M13 9L8 9l-2 3" /></>,
  walk: <><Circle cx={12.5} cy={4.5} r={1.8} /><Path d="M12 9v6l3 6M12 15l-3 6M12 9l-3 4M12 9l4 4" /></>,
  bike: <><Circle cx={6} cy={16} r={4} /><Circle cx={18} cy={16} r={4} /><Path d="M6 16l4-8h5l3 8M10 8l3 8h-7M14 5h3" /></>,
  lift: <Path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10" />,
  pulse: <Path d="M3 12.5h4l2.5-7 4.5 13 2.5-6H21" />,
  flame: <Path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 3 2 3 3 1-2 2-4 1-8z" />,
  mountain: <Path d="M2.5 19.5L9 7l4 7 2.5-4 6 9.5z" />,
  stairs: <Path d="M3 20h5v-5h5v-5h5V5h3" />,
  swim: <><Circle cx={16.5} cy={7.5} r={1.8} /><Path d="M4 12l6-5 5 6M2.5 17c2 0 2-1.3 4-1.3s2 1.3 4 1.3 2-1.3 4-1.3 2 1.3 4 1.3 2-1.3 3-1.3" /></>,
  stretch: <><Circle cx={12} cy={5} r={1.8} /><Path d="M12 9v5M4 11l8-2 8 2M5 19l7-5 7 5M5 19h14" /></>,
  racket: <><Circle cx={10} cy={9} r={6} /><Path d="M14.5 13.5L20 19.5" /><Circle cx={19} cy={7} r={1} /></>,
  skate: <Path d="M7 3v9l9 2c2 .5 2 3 2 3H5V3M4 21h15" />,
};
export type Shape = keyof typeof shapes;

/** The battery as the iPhone draws it: solid as far as it is charged, half as strong for the rest */
export const Battery = ({ level, tint }: { level: number; tint: string }) => (
  <Svg width={27.7} height={12.7} viewBox="0 0 27.7 12.7">
    <ClipPath id="charged">
      <Rect width={(25 * level) / 100} height={12.7} />
    </ClipPath>
    <Rect width={25} height={12.7} rx={4} fill="#fff" fillOpacity={0.5} />
    <Rect width={25} height={12.7} rx={4} fill={tint} clipPath="url(#charged)" />
    <Path d="M25.8 4.2C27 4.6 27.7 5.4 27.7 6.35S27 8.1 25.8 8.5Z" fill="#fff" fillOpacity={0.5} />
  </Svg>
);

/** A glass with + or -, as on the watch and the widget. The same numbers are in Widgets.swift. */
export const Drink = ({ minus = false }: { minus?: boolean }) => (
  <Svg width="100%" height="100%" viewBox="0 0 168 96" fill="none">
    <Path d="M49 27H83L79 66Q78 70 74 70H58Q54 70 53 66Z" stroke="#fff" strokeWidth={5} strokeLinejoin="round" />
    <Path d="M51 42Q59 37 66 42Q73 47 81 42L78 68H55Z" fill="#fff" />
    <Circle cx={114} cy={48} r={16} fill="#fff" />
    <Path d={minus ? 'M106 48H122' : 'M106 48H122M114 40V56'} stroke="#26262b" strokeWidth={4.5} strokeLinecap="round" />
  </Svg>
);

export const Icon = ({ shape, tint, size = 22 }: { shape: Shape; tint: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    {shape === 'steps' ? (
      <G fill={tint} stroke="none">
        <Ellipse cx={7.5} cy={8} rx={3.3} ry={5} />
        <Ellipse cx={7.8} cy={16} rx={2.3} ry={2} />
        <Ellipse cx={16.5} cy={11} rx={3.3} ry={5} />
        <Ellipse cx={16.2} cy={19} rx={2.3} ry={2} />
      </G>
    ) : (
      shapes[shape]
    )}
  </Svg>
);
