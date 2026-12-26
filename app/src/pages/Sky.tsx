import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Open } from '../../App';
import { AirPage, type MetLine } from '../air/AirPage';
import { chosenProvider, PROVIDERS, type Met } from '../weatherFrom';
import { noted } from '../db';
import type { Source } from '../air/turns';
import { showWeather, useWatch } from '../watch';
import { chooseArea, chooseProvider, chosenArea, keyOf, nameOfArea, refresh, shorten, useWeather } from '../weather';

const TINTS = { yellow: '#ffd60a', orange: '#ff9500', red: '#ff3b30' };
/** The worst warning for where someone is, or that there is none */
function lineOf({ warnings }: Met, onPress: () => void): MetLine {
  const worst = warnings.find(({ here, to }) => here && to > Date.now());
  return worst ? { text: `${worst.level} ${worst.type.toLowerCase().replace('-', ' ')} warning`, tint: TINTS[worst.level], onPress } : { text: 'no warnings, report', onPress };
}
/** \uf8ff is the apple */
const CREDITS: Record<Source, [name: string, link: () => string]> = {
  apple: ['\uf8ff Weather', () => noted('apple_legal') ?? 'https://weatherkit.apple.com/legal-attribution.html'],
  google: ['Google Maps', () => 'https://www.google.com/maps'],
  meteo: ['Open-Meteo.com', () => 'https://open-meteo.com'],
  met: ['Met Éireann', () => 'https://www.met.ie'],
};
/** `missed`: the chosen one did not answer, so this is from another */
function creditOf(source: Source = 'meteo', missed: string | false) {
  const [name, link] = CREDITS[source];
  return { text: `${missed ? `instead of ${missed}: ` : 'weather: '}${name} · radar: RainViewer.com`, onPress: () => void Linking.openURL(link()) };
}

const SHORT = { apple: 'apple', google: 'google', meteo: 'open-meteo' };

/** The tab of the weather. What it shows is also what the watch shows: at once when it is connected, or with the next sync. */
export function Sky({ open, on }: { open: Open; on: boolean }) {
  const { areas, chosen, held, loading, problem } = useWeather();
  const { phase } = useWatch();
  const { bottom } = useSafeAreaInsets();
  const [from, setFrom] = useState(chosenProvider);
  const area = areas[chosen];
  const key = area && keyOf(area);
  const mine = key ? held[key] : undefined;

  useEffect(() => void shorten(), []);
  useEffect(() => {
    if (!on || !key) return;
    const look = () => void refresh();
    look();
    const timer = setInterval(look, 5 * 60_000);
    const awake = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => {
      clearInterval(timer);
      awake.remove();
    };
  }, [on, key]);

  // Another place or newer weather: told to the watch once, when nothing else is going on
  const told = useRef(mine && `${key} ${mine.at}`);
  const now = mine && `${key} ${mine.at}`;
  useEffect(() => {
    if (!now || told.current === now || phase !== 'off') return;
    const timer = setTimeout(() => {
      if (showWeather()) told.current = now;
    }, 1200);
    return () => clearTimeout(timer);
  }, [now, phase]);

  return (
    <View style={styles.page}>
      <AirPage
        key={key ?? 'none'}
        on={on}
        forecast={mine?.forecast ?? null}
        message={problem ? { strong: 'no weather,', soft: problem.toLowerCase().replace(/\.$/, '') } : loading ? { strong: 'one moment,', soft: 'looking out of the window' } : { strong: 'where are you?', soft: 'add a place and the sky comes in' }}
        places={areas.map((one) => nameOfArea(one, held))}
        place={chosen}
        onPlace={(index) => (index === chosen && chosenArea() ? void refresh() : chooseArea(index))}
        onAdd={() => open('weather')}
        met={mine?.met ? lineOf(mine.met, () => open('report')) : undefined}
        from={{ names: PROVIDERS.map((one) => SHORT[one]), chosen: PROVIDERS.indexOf(from), onChoose: (index) => { setFrom(PROVIDERS[index]); void chooseProvider(PROVIDERS[index]); } }}
        credit={mine && creditOf(mine.source, !!mine.why && SHORT[from])}
        below={Math.max(bottom, 16) + 62 + 8}
      />
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#000000' } });
