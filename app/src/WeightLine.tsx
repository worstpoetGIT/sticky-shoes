import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { dayStart } from './calc';
import { drawn, SPANS, type Path, type Span } from './scale';
import { Text } from './Text';
import { SMALL } from './letters';
import { color } from './theme';
import { Choice } from './ui';
import { useSlide } from './useSlide';

const TALL = 190;
const EDGE = 8;
const NAMES = Object.keys(SPANS) as Span[];
const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const kilos = (value: number) => (Math.round(value * 10) / 10).toFixed(1);
const signed = (value: number) => {
  const tenth = Math.round(value * 10) / 10;
  return tenth ? `${tenth > 0 ? '+' : '−'}${Math.abs(tenth).toFixed(1)} kg` : 'no change';
};

/** The weight over a week or many months: a dot for every weighing, and a calm line through them. Slide over it to read. */
export function WeightLine({ weights, today, path }: { weights: Record<string, number>; today: string; path?: Path | null }) {
  const [span, setSpan] = useState<Span>('Month');
  const [width, setWidth] = useState(0);
  const found = drawn(weights, today, span, path);
  const wide = Math.max(1, width - 2 * EDGE);
  const at = ({ x, y }: { x: number; y: number }) => [EDGE + x * wide, EDGE + y * (TALL - 2 * EDGE)] as const;
  const { chosen, slide, clear } = useSlide((x) => {
    if (!found || !width) return null;
    const part = (x - EDGE) / wide;
    return found.points.reduce((best, point, index) => (Math.abs(point.x - part) < Math.abs(found.points[best].x - part) ? index : best), 0);
  });
  const point = chosen === null ? undefined : found?.points[chosen];
  const list = (points: { x: number; y: number }[]) => points.map((one) => at(one).join()).join(' ');
  const text = { fill: color.dim, ...SMALL };
  return (
    <View style={styles.all}>
      <Choice options={NAMES} chosen={span} onChoose={(next) => { clear(); setSpan(next); }} />
      {found ? (
        <>
          <View>
            <Text style={styles.big}>{point ? kilos(point.kilos) : kilos(found.now)}<Text style={styles.dim}> kg</Text></Text>
            <Text style={styles.dim}>
              {point ? `on ${short(point.day)}` : found.change === null ? 'one weight so far' : `on average, ${signed(found.change)} since ${short(found.first)}`}
            </Text>
          </View>
          <View style={{ height: TALL + 18 }} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} {...slide}>
            {width > 0 && (
              <Svg width={width} height={TALL + 18} pointerEvents="none">
                {found.path.length > 1 && <Polyline points={list(found.path)} fill="none" stroke={color.green} strokeWidth={2} strokeDasharray="5 5" strokeOpacity={0.8} />}
                {point && <Line x1={at(point)[0]} x2={at(point)[0]} y1={0} y2={TALL} stroke="#fff" strokeOpacity={0.25} />}
                <Polyline points={list(found.line)} fill="none" stroke={color.cyan} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
                {found.points.map((one, index) => (
                  <Circle key={one.day} cx={at(one)[0]} cy={at(one)[1]} r={index === chosen ? 5 : found.points.length > 60 ? 1.6 : 3} fill={index === chosen ? '#fff' : color.cyan} fillOpacity={index === chosen ? 1 : 0.55} />
                ))}
                <SvgText {...text} x={0} y={10}>{kilos(found.top)}</SvgText>
                <SvgText {...text} x={0} y={TALL}>{kilos(found.bottom)}</SvgText>
                <SvgText {...text} x={0} y={TALL + 15}>{short(found.first)}</SvgText>
                <SvgText {...text} x={width} y={TALL + 15} textAnchor="end">today</SvgText>
              </Svg>
            )}
          </View>
          {found.path.length > 1 && <Text style={styles.path}>- - -  the way to your target</Text>}
        </>
      ) : (
        <Text style={styles.dim}>{Object.keys(weights).length ? 'Not weighed in this time.' : 'Your line begins with your first weight.'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 10 },
  big: { color: color.text, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  dim: { color: color.dim, fontSize: 14, fontWeight: '400', letterSpacing: 0 },
  path: { color: color.green, fontSize: 13 },
});
