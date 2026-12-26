// The letters of our app: Peace Sans for titles outside the cards, Open Sauce One for everything else.
// Sums only, so that it can be tested without a phone.
import type { TextStyle } from 'react-native';

/** Write this as the `fontFamily` of a title. Never inside a card. */
export const HEADING = 'PeaceSans';

/** Every weight is a file of its own, called as in assets/fonts */
const WEIGHTS: Record<string, string> = {
  400: 'OpenSauceOne-Regular',
  500: 'OpenSauceOne-Medium',
  600: 'OpenSauceOne-SemiBold',
  700: 'OpenSauceOne-Bold',
  800: 'OpenSauceOne-ExtraBold',
  900: 'OpenSauceOne-Black',
};
export const body = (weight: TextStyle['fontWeight'] = '400') => WEIGHTS[weight === 'bold' ? 700 : weight === 'normal' ? 400 : weight] ?? WEIGHTS[400];

/** Both are drawn bigger than the letters of the iPhone. This makes them as big and as wide as those. */
export const SMALLER = 0.94;

/** `inside` another text: what is not said here comes from that one */
export function lettered({ fontFamily, fontWeight, fontSize, ...rest }: TextStyle, inside = false): TextStyle {
  const family = fontFamily ?? (fontWeight === undefined && inside ? undefined : body(fontWeight));
  const size = fontSize ?? (inside ? undefined : 14);
  return { ...rest, ...(family && { fontFamily: family }), ...(size && { fontSize: size * SMALLER }) };
}

/** For what is drawn into a chart */
export const SMALL = { fontFamily: body('600'), fontSize: 11 * SMALLER };
