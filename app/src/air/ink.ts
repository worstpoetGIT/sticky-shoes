import { Platform } from 'react-native';

/** One colour on black. What matters less is only paler. */
export const INK = '#fcf6ed';
export const pale = (part: number) => `rgba(252,246,237,${part})`;
export const [SOFT, FAINT, THIN] = [pale(0.5), pale(0.3), pale(0.14)];
export const FONT = Platform.select({ ios: 'Helvetica Neue', default: '"Helvetica Neue", Helvetica, Arial, sans-serif' });
/** With a real minus, which is as wide as a digit */
export const degrees = (value: number) => `${Math.round(value)}°`.replace('-', '−');
