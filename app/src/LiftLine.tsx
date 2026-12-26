import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { dayStart } from './calc';
import { lineOf } from './liftLine';
import { setText, type Lifts } from './lifts';
import { Text } from './Text';
import { SMALL } from './letters';
import { color } from './theme';
import { useSlide } from './useSlide';

const TALL = 130;
const EDGE = 8;
const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The best set of every day you did it. Slide over it to read. Nothing with less than two days. */
export function LiftLine({ lifts, exercise }: { lifts: Lifts[]; exercise: string }) {
  const [width, setWidth] = useState(0);
  const found = lineOf(lifts, exercise);
  const wide = Math.max(1, width - 2 * EDGE);
  const { chosen, slide } = useSlide((x) => {
    if (!found || !width) return null;
    const part = (x - EDGE) / wide;
    return found.points.reduce((best, point, index) => (Math.abs(point.x - part) < Math.abs(found.points[best].x - part) ? index : best), 0);
  });
  if (!found) return null;
  const { points, unit, change, top, bottom } = found;
  const at = ({ x, y }: { x: number; y: number }) => [EDGE + x * wide, EDGE + y * (TALL - 2 * EDGE)] as const;
  const point = chosen === null ? undefined : points[chosen];
  const round = (value: number) => String(Math.round(value * 10) / 10);
  const text = { fill: color.dim, ...SMALL };
  return (
    <View style={styles.all}>
      <View>
        <Text style={styles.big}>{setText((point ?? points[points.length - 1]).best)}</Text>
        <Text style={styles.dim}>
          {point ? `on ${short(point.day)}` : change ? `${change > 0 ? '+' : '−'}${round(Math.abs(change))} ${unit} since ${short(points[0].day)}` : `the same since ${short(points[0].day)}`}
        </Text>
      </View>
      <View style={{ height: TALL + 18 }} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} {...slide}>
        {width > 0 && (
          <Svg width={width} height={TALL + 18} pointerEvents="none">
            {point && <Line x1={at(point)[0]} x2={at(point)[0]} y1={0} y2={TALL} stroke="#fff" strokeOpacity={0.25} />}
            <Polyline points={points.map((one) => at(one).join()).join(' ')} fill="none" stroke={color.violet} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            {points.map((one, index) => <Circle key={one.day} cx={at(one)[0]} cy={at(one)[1]} r={index === chosen ? 5.5 : points.length > 50 ? 1.8 : 3.5} fill={index === chosen ? '#fff' : color.violet} />)}
            <SvgText {...text} x={0} y={10}>{round(top)}</SvgText>
            <SvgText {...text} x={0} y={TALL}>{round(bottom)}</SvgText>
            <SvgText {...text} x={0} y={TALL + 15}>{short(points[0].day)}</SvgText>
            <SvgText {...text} x={width} y={TALL + 15} textAnchor="end">{short(points[points.length - 1].day)}</SvgText>
          </Svg>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 8 },
  big: { color: color.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  dim: { color: color.dim, fontSize: 14 },
});
