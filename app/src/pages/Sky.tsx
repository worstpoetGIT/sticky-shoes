import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Open } from '../../App';
import { AirPage } from '../air/AirPage';
import { creditOf, lineOf } from '../air/credit';
import { PROVIDERS } from '../air/turns';
import { chosenProvider } from '../weatherFrom';
import { inShort, openCredits, useCredits } from '../credits';
import { showWeather, useWatch } from '../watch';
import { chooseArea, chooseProvider, chosenArea, keyOf, nameOfArea, readyOthers, refresh, shorten, useWeather } from '../weather';

const SHORT = { google: 'google', meteo: 'open-meteo' };

/** The tab of the weather. What it shows is also what the watch shows: at once when it is connected, or with the next sync. */
export function Sky({ open, on }: { open: Open; on: boolean }) {
  const { areas, chosen, held, loading, problem } = useWeather();
  const { phase } = useWatch();
  const { bottom } = useSafeAreaInsets();
  const [from, setFrom] = useState(chosenProvider);
  const credits = useCredits();
  const area = areas[chosen];
  const key = area && keyOf(area);
  const mine = key ? held[key] : undefined;

  useEffect(() => void shorten(), []);
  useEffect(() => {
    if (!on || !key) return;
    const look = () => void refresh().then(readyOthers);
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
        corner={credits ? { text: inShort(credits), onPress: openCredits } : undefined}
        met={mine?.met ? lineOf(mine.met, () => open('report')) : undefined}
        from={{ names: PROVIDERS.map((one) => SHORT[one]), chosen: PROVIDERS.indexOf(from), onChoose: (index) => { setFrom(PROVIDERS[index]); chooseProvider(PROVIDERS[index]); } }}
        source={mine?.provider}
        onShare={mine && (() => open('film'))}
        credit={mine && creditOf(mine.source, !!mine.why && mine.provider === from && SHORT[from])}
        below={Math.max(bottom, 16) + 62 + 8}
      />
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#000000' } });
