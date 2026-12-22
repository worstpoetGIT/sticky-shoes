import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { span } from './activities';
import type { Night as Slept } from './data';
import { clock } from './pages/Today';
import { color } from './theme';

/** From top to bottom, as sleep charts usually are */
const STAGES = [
  { name: 'Awake', kinds: [4], tint: color.orange },
  { name: 'REM', kinds: [2], tint: color.cyan },
  { name: 'Light', kinds: [1, 5], tint: color.purple },
  { name: 'Deep', kinds: [3], tint: '#3d2fd6' },
];
const ROW = 26;

/** One night: when it was which stage, and how much of each */
export function Night({ night }: { night: Slept }) {
  const [width, setWidth] = useState(0);
  const { start, end, stages, score, heart, oxygen, breaths, hrv } = night;
  const all = Math.max(1, stages.reduce((total, [, minutes]) => total + minutes, 0));
  let at = 0;
  const parts = stages.map(([kind, minutes]) => {
    const x = at;
    at += minutes;
    return { x, minutes, row: STAGES.findIndex(({ kinds }) => kinds.includes(kind)) };
  });
  const facts = [
    score && `score ${score}`,
    heart && `${heart} bpm`,
    oxygen && `oxygen ${oxygen}%`,
    breaths && `${breaths} breaths a minute`,
    hrv && `HRV ${hrv} ms`,
  ].filter(Boolean);
  return (
    <View style={styles.night}>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: STAGES.length * ROW }}>
        {width > 0 && (
          <Svg width={width} height={STAGES.length * ROW}>
            {parts.map(({ x, minutes, row }, index) =>
              row < 0 ? null : (
                <Rect
                  key={index}
                  x={(x / all) * width}
                  y={row * ROW + 4}
                  width={Math.max(2, (minutes / all) * width - 1)}
                  height={ROW - 8}
                  rx={3}
                  fill={STAGES[row].tint}
                />
              ),
            )}
          </Svg>
        )}
      </View>
      <View style={styles.between}>
        <Text style={styles.dim}>{clock(start * 1000)}</Text>
        <Text style={styles.dim}>{clock(end * 1000)}</Text>
      </View>
      <View style={styles.between}>
        {STAGES.map(({ name, kinds, tint }) => (
          <View key={name}>
            <Text style={[styles.name, { color: tint }]}>{name}</Text>
            <Text style={styles.amount}>
              {span(stages.filter(([kind]) => kinds.includes(kind)).reduce((total, [, minutes]) => total + minutes, 0))}
            </Text>
          </View>
        ))}
      </View>
      {facts.length > 0 && <Text style={styles.dim}>{facts.join(' · ')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  night: { gap: 8, paddingBottom: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  dim: { color: color.dim, fontSize: 13 },
  name: { fontSize: 12, fontWeight: '700' },
  amount: { color: color.text, fontSize: 14, fontWeight: '600' },
});
