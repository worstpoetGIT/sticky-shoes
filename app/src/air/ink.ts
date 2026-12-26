/** One colour on black. What matters less is only paler. */
export const INK = '#fcf6ed';
export const pale = (part: number) => `rgba(252,246,237,${part})`;
export const [SOFT, FAINT, THIN] = [pale(0.5), pale(0.3), pale(0.14)];
/** With a real minus, which is as wide as a digit */
export const degrees = (value: number) => `${Math.round(value)}°`.replace('-', '−');
