// Who the weather is from, and what Met Éireann warns of: under the page, and in what is shared of it
import { Linking } from 'react-native';
import type { Met } from '../weatherFrom';
import type { MetLine } from './AirPage';
import type { Source } from './turns';

const TINTS = { yellow: '#ffd60a', orange: '#ff9500', red: '#ff3b30' };
/** The worst warning for where someone is, or that there is none */
export function lineOf({ warnings }: Met, onPress: () => void): MetLine {
  const worst = warnings.find(({ here, to }) => here && to > Date.now());
  return worst ? { text: `${worst.level} ${worst.type.toLowerCase().replace('-', ' ')} warning`, tint: TINTS[worst.level], onPress } : { text: 'no warnings, report', onPress };
}
const CREDITS: Record<Source, [name: string, link: string]> = {
  google: ['Google Maps', 'https://www.google.com/maps'],
  meteo: ['Open-Meteo.com', 'https://open-meteo.com'],
  met: ['Met Éireann', 'https://www.met.ie'],
};
/** `missed`: the chosen one did not answer, so this is from another */
export function creditOf(source: Source = 'meteo', missed: string | false) {
  const [name, link] = CREDITS[source] ?? CREDITS.meteo;
  return { text: `${missed ? `instead of ${missed}: ` : 'weather: '}${name} · radar: RainViewer.com`, onPress: () => void Linking.openURL(link) };
}
