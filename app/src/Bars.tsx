import { useState } from 'react';
import { View, type GestureResponderHandlers } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { METRICS, show, type Bar, type Metric } from './metrics';
import { SMALL } from './letters';
import { color } from './theme';

export function Bars({ bars, metric, marks, height: tall = 150, chosen = null, slide, onWidth }: {
  bars: Bar[];
  metric: Metric;
  /** A question mark where nothing was recorded */
  marks: boolean;
  height?: number;
  chosen?: number | null;
  slide?: GestureResponderHandlers;
  onWidth?: (width: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const { tint, dim } = METRICS[metric];
  // Standing is yes or no in an hour: a low bar where it was no
  const yesNo = metric === 'Stand' && bars.length === 24;
  const goal = bars.at(-1)?.goal ?? 0;
  // Room for the words above the line of the goal, also in a small chart
  const room = goal > 0 ? Math.max(1.1, tall / (tall - 17)) : 1.1;
  const top = yesNo ? 1.1 : Math.max(1, goal, ...bars.map((bar) => bar.value ?? 0)) * room;
  const cell = width / bars.length;
  const wide = Math.min(26, cell * 0.62);
  const line = tall - (tall * goal) / top;
  const text = { fill: color.dim, ...SMALL };
  return (
    <View
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
        onWidth?.(nativeEvent.layout.width);
      }}
      style={{ height: tall + 22 }}
      {...slide}
    >
      {width > 0 && (
        <Animated.View key={metric + bars.map((bar) => bar.name).join()} entering={FadeIn.duration(220)} pointerEvents="none">
          <Svg width={width} height={tall + 22}>
            {chosen !== null && <Rect x={chosen * cell} y={0} width={cell} height={tall} rx={Math.min(8, cell / 2)} fill="#fff" fillOpacity={0.12} />}
            {bars.map(({ value, goal: own, label }, index) => {
              const x = index * cell + (cell - wide) / 2;
              const height = yesNo && value === 0 ? 14 : ((value ?? 0) / top) * tall;
              const low = (yesNo && value === 0) || (own && value !== null && value < own);
              return [
                value === null
                  ? marks && <Rect key="none" x={x + 1} y={tall - 40} width={wide - 2} height={39} rx={7} stroke="#555" strokeDasharray="4 4" fill="none" />
                  : <Rect key="bar" x={x} y={tall - height} width={wide} height={height} rx={Math.min(7, wide / 2, height / 2)} fill={low ? dim : tint} />,
                value === null && marks && <SvgText key="mark" {...text} x={x + wide / 2} y={tall - 16} textAnchor="middle">?</SvgText>,
                <SvgText key="label" {...text} x={x + wide / 2} y={tall + 16} textAnchor="middle">{label}</SvgText>,
              ];
            })}
            {goal > 0 && <Line x1={0} x2={width} y1={line} y2={line} stroke="#fff" strokeOpacity={0.45} strokeDasharray="3 4" />}
            {goal > 0 && <SvgText {...text} x={width} y={line - 5} textAnchor="end">{`goal ${show(goal, metric)}`}</SvgText>}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}
