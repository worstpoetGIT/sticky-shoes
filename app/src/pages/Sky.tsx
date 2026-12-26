import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Open } from '../../App';
import { AirPage } from '../air/AirPage';
import { showWeather, useWatch } from '../watch';
import { chooseArea, chosenArea, keyOf, nameOfArea, refresh, useWeather } from '../weather';

/** The tab of the weather. What it shows is also what the watch shows: at once when it is connected, or with the next sync. */
export function Sky({ open, on }: { open: Open; on: boolean }) {
  const { areas, chosen, held, loading, problem } = useWeather();
  const { phase } = useWatch();
  const { bottom } = useSafeAreaInsets();
  const area = areas[chosen];
  const key = area && keyOf(area);
  const mine = key ? held[key] : undefined;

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
        below={Math.max(bottom, 16) + 62 + 8}
      />
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#000000' } });
