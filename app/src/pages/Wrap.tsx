import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type TextStyle } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeInDown, FadeInRight, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Path } from 'react-native-svg';
import { ACTIVITIES, span } from '../activities';
import { dayStart } from '../calc';
import { useData, hasWatch } from '../data';
import { feel } from '../haptics';
import { Icon, type Shape } from '../icons';
import { yearOf, type Year } from '../insights';
import { HEADING } from '../letters';
import { setText } from '../lifts';
import { keepFile } from '../send';
import { sharePicture } from '../share';
import { Text } from '../Text';
import { color } from '../theme';
import { Button } from '../ui';

/** Milliseconds for one scene */
const TIME = 6500;
const KCAL_PIZZA = 293; // a slice of 110 g
const MARATHON = 42.195;

const date = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const whole = (value: number) => Math.round(value).toLocaleString('en');
const one = (value: number) => (Math.round(value * 10) / 10).toLocaleString('en');
/** Kilos of a body, as the scales say them */
const two = (value: number) => (Math.round(value * 100) / 100).toLocaleString('en');
const plural = (count: number, word: string) => `${whole(count)} ${word}${Math.round(count) === 1 ? '' : 's'}`;

/** From 0 to 1, again and again. `back`: and down again. */
function useLoop(duration: number, back = false, easing = back ? Easing.inOut(Easing.quad) : Easing.linear) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withRepeat(withTiming(1, { duration, easing }), -1, back);
    return () => cancelAnimation(at);
  }, []);
  return at;
}

/** Runs up to its number, fast first */
function Count({ to, show = whole, style }: { to: number; show?: (value: number) => string; style: TextStyle | TextStyle[] }) {
  const [part, setPart] = useState(0);
  useEffect(() => {
    const start = Date.now();
    let frame = 0;
    const next = () => {
      const passed = Math.min(1, (Date.now() - start - 250) / 1500);
      setPart(passed <= 0 ? 0 : 1 - (1 - passed) ** 4);
      if (passed < 1) frame = requestAnimationFrame(next);
      else feel.press();
    };
    frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <Text style={style} adjustsFontSizeToFit numberOfLines={1}>{show(part === 1 ? to : to * part)}</Text>;
}

const Late = ({ after, children }: { after: number; children: ReactNode }) => <Animated.View entering={FadeInDown.delay(after).duration(520)}>{children}</Animated.View>;

type Size = { width: number; height: number };
type Scene = { id: string; back: string; ink: string; art: (size: Size) => ReactNode; words: ReactNode };

/** The words of a scene: a line, a number as big as it can be, and what it means */
const Words = ({ ink, over, to, show, unit, children }: { ink: string; over: string; to: number; show?: (value: number) => string; unit?: string; children?: ReactNode }) => (
  <>
    <Late after={0}><Text style={[styles.over, { color: ink }]}>{over}</Text></Late>
    <Count to={to} show={show} style={[styles.huge, { color: ink }]} />
    {unit && <Late after={250}><Text style={[styles.unit, { color: ink }]}>{unit}</Text></Late>}
    <Late after={1500}>{children}</Late>
  </>
);
const Line = ({ ink, children }: { ink: string; children: ReactNode }) => <Text style={[styles.line, { color: ink }]}>{children}</Text>;

// ---- The moving pictures. All of them only move, turn, grow and fade, which the screen does at its full rate.

const ring = (radius: number) => {
  const away = radius * Math.SQRT1_2;
  return `M${50 - away} ${50 + away}A${radius} ${radius} 0 1 1 ${50 + away} ${50 + away}`;
};
function Turning({ size, radius, tint, time, left }: { size: number; radius: number; tint: string; time: number; left?: boolean }) {
  const at = useLoop(time);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(left ? -360 : 360) * at.value}deg` }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, turn]}>
      <Svg width={size} height={size} viewBox="0 0 100 100"><Path d={ring(radius)} stroke={tint} strokeWidth={8} strokeLinecap="round" fill="none" /></Svg>
    </Animated.View>
  );
}
function Opening({ width, height }: Size) {
  const size = width * 1.5;
  const grown = useSharedValue(0.2);
  useEffect(() => {
    grown.value = withSpring(1, { duration: 1400, dampingRatio: 0.7 });
  }, []);
  const place = useAnimatedStyle(() => ({ transform: [{ scale: grown.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: height * 0.5 - size / 2 }, place]}>
      <Turning size={size} radius={45} tint={color.red} time={9000} />
      <Turning size={size} radius={35.5} tint={color.leaf} time={7000} left />
      <Turning size={size} radius={26} tint={color.blue} time={5000} />
    </Animated.View>
  );
}

const STEPS = 12;
function Foot({ index, at, width, height }: { index: number; at: SharedValue<number> } & Size) {
  const fade = useAnimatedStyle(() => {
    const age = at.value * (STEPS + 6) - index;
    return { opacity: age < 0 ? 0 : age < 0.5 ? age * 2 : age < 6 ? 1 : Math.max(0, 7 - age) };
  });
  const left = index % 2 === 0;
  // Up the screen, in a bend
  const along = index / (STEPS - 1);
  const x = width * (0.12 + 0.68 * along) + (left ? -26 : 26);
  const y = height * (0.92 - 0.46 * along ** 1.35);
  return (
    <Animated.View style={[{ position: 'absolute', left: x - 25, top: y - 45 }, fade]}>
      <Svg width={62} height={90} viewBox="0 0 34 50">
        <Path transform={`rotate(${32 + (left ? -6 : 6)} 17 25) ${left ? '' : 'translate(34 0) scale(-1 1)'}`} d="M17 3C24 3 26 10 25 17C24 23 23 26 23 29H11C11 25 8 20 8 14C8 8 11 3 17 3ZM11 33H23C24 40 22 46 17 46C12 46 10 40 11 33Z" fill="#000" />
      </Svg>
    </Animated.View>
  );
}
function Walking(size: Size) {
  const at = useLoop(5200);
  return Array.from({ length: STEPS }, (_, index) => <Foot key={index} index={index} at={at} {...size} />);
}

function GrowingBar({ part, index, wide, tall, best }: { part: number; index: number; wide: number; tall: number; best: boolean }) {
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = withDelay(200 + index * 45, withSpring(1, { duration: 900, dampingRatio: 0.7 }));
  }, []);
  const height = Math.max(wide, part * tall);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * (height + 40) }] }));
  return <Animated.View style={[{ width: wide, height, borderRadius: wide / 2, backgroundColor: best ? color.green : '#17502f' }, place]} />;
}
function Bars({ width, height, year }: Size & { year: Year }) {
  const most = Math.max(1, ...year.bars.map(({ steps }) => steps));
  const best = year.best && (year.byMonth ? year.best.day.slice(0, 7) : year.best.day);
  const cell = (width - 40) / Math.max(7, year.bars.length);
  return (
    <View style={[styles.bars, { height: height * 0.46 }]}>
      {year.bars.map(({ day, steps }, index) => (
        <View key={day} style={styles.bar}>
          <GrowingBar index={index} wide={cell * 0.68} tall={height * 0.38} part={steps / most} best={!!best && day.startsWith(best)} />
          {year.byMonth && <Text style={styles.letter}>{dayStart(day).toLocaleDateString('en', { month: 'narrow' })}</Text>}
        </View>
      ))}
    </View>
  );
}

/** Two waves long, so that it can start over without a jump */
const wave = (width: number, tall: number) => {
  const half = width / 2;
  const bend = Array.from({ length: 4 }, (_, index) => `q${half / 2} ${index % 2 ? 26 : -26} ${half} 0`).join('');
  return `M0 26${bend}V${tall}H0Z`;
};
function Wave({ width, height, tint, time, rise }: Size & { tint: string; time: number; rise: number }) {
  const [side, up] = [useLoop(time), useSharedValue(0)];
  useEffect(() => {
    up.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) });
  }, []);
  const tall = height * rise;
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: -side.value * width }, { translateY: (1 - up.value) * (tall + 30) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, bottom: 0, width: width * 2, height: tall }, place]}>
      <Svg width={width * 2} height={tall}><Path d={wave(width, tall)} fill={tint} /></Svg>
    </Animated.View>
  );
}
function Bubble({ index, width, height }: { index: number } & Size) {
  const at = useLoop(2600 + ((index * 733) % 1900));
  const big = 8 + ((index * 5) % 14);
  const place = useAnimatedStyle(() => ({ opacity: Math.min(1, 4 * (1 - at.value)) * 0.55, transform: [{ translateY: -at.value * height * 0.42 }] }));
  return <Animated.View style={[{ position: 'absolute', bottom: -10, left: ((index * 137) % 100) / 100 * width, width: big, height: big, borderRadius: big, backgroundColor: '#fff' }, place]} />;
}
const Water = (size: Size) => (
  <>
    <Wave {...size} tint="#0d5fc0" time={5200} rise={0.56} />
    <Wave {...size} tint={color.blue} time={3600} rise={0.52} />
    {Array.from({ length: 9 }, (_, index) => <Bubble key={index} index={index} {...size} />)}
  </>
);

/** One big sign, jumping */
function Jumping({ shape, width, height }: { shape: Shape } & Size) {
  const at = useLoop(620, true);
  const size = width * 0.95;
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: -46 * at.value }, { rotate: `${-14 + 10 * at.value}deg` }, { scale: 1 + 0.06 * at.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: (width - size) / 2, top: height * 0.5 }, place]}><Icon shape={shape} tint="#000" size={size} /></Animated.View>;
}

function Plate({ index, side, width }: { index: number; side: -1 | 1; width: number }) {
  const at = useSharedValue(1);
  useEffect(() => {
    at.value = withDelay(350 + index * 330, withSpring(0, { duration: 620, dampingRatio: 0.62 }));
  }, []);
  const tall = [230, 230, 180, 130][index];
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: side * at.value * width }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top: 115 - tall / 2, width: 24, height: tall, borderRadius: 8, backgroundColor: ['#000', '#241336', '#000', '#241336'][index] }, side < 0 ? { left: 74 - index * 28 } : { right: 74 - index * 28 }, place]} />
  );
}
const Barbell = ({ width, height }: Size) => (
  <View style={{ position: 'absolute', left: 14, right: 14, height: 230, top: height * 0.6 }}>
    <View style={{ position: 'absolute', left: -14, right: -14, top: 109, height: 12, borderRadius: 6, backgroundColor: '#000' }} />
    {[0, 1, 2].flatMap((index) => ([-1, 1] as const).map((side) => <Plate key={`${index} ${side}`} index={index} side={side} width={width} />))}
  </View>
);

function Star({ index, width, height }: { index: number } & Size) {
  const at = useLoop(900 + ((index * 389) % 1700), true);
  const big = 3 + ((index * 7) % 5);
  const fade = useAnimatedStyle(() => ({ opacity: 0.2 + 0.8 * at.value, transform: [{ scale: 0.7 + 0.6 * at.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: ((index * 61) % 97) / 97 * width, top: height * (0.06 + 0.9 * (((index * 37) % 89) / 89)), width: big, height: big, borderRadius: big, backgroundColor: '#fff' }, fade]} />;
}
function Night({ width, height }: Size) {
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) });
  }, []);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.5 }, { rotate: `${-30 + 18 * up.value}deg` }] }));
  const size = width * 0.72;
  return (
    <>
      {Array.from({ length: 34 }, (_, index) => <Star key={index} index={index} width={width} height={height} />)}
      <Animated.View style={[{ position: 'absolute', right: -size * 0.12, top: height * 0.56 }, place]}>
        <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M20 14.5A8.4 8.4 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5z" fill="#cfc8ff" /></Svg>
      </Animated.View>
    </>
  );
}

function Flame({ index, width }: { index: number; width: number }) {
  const at = useLoop(340 + index * 70, true);
  const size = width * [0.62, 0.86, 0.62][index];
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: size / 2 }, { scaleY: 0.9 + 0.18 * at.value }, { scaleX: 1.04 - 0.08 * at.value }, { translateY: -size / 2 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', bottom: -30, left: width * [-0.14, 0.07, 0.52][index] }, place]}>
      <Svg width={size} height={size * 1.15} viewBox="4 1 16 20" preserveAspectRatio="none">
        <Path d="M12 2c1 4 7 7 7 13a7 7 0 0 1-14 0c0-4 2-5 2-8 2 1 3 2 3 4 2-2 3-5 2-9z" fill={['#7d0a0a', '#000', '#7d0a0a'][index]} />
      </Svg>
    </Animated.View>
  );
}
const Fire = ({ width }: Size) => [0, 2, 1].map((index) => <Flame key={index} index={index} width={width} />);

function Beat({ index, size }: { index: number; size: number }) {
  const at = useLoop(2100);
  const place = useAnimatedStyle(() => {
    const part = (at.value + index / 3) % 1;
    return { opacity: 0.6 * (1 - part), transform: [{ scale: 0.5 + 1.5 * part }] };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, borderWidth: 3, borderColor: color.red }, place]} />;
}
function Heart({ width, height }: Size) {
  const at = useLoop(350, true);
  const size = width * 0.62;
  const place = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + 0.14 * at.value }] }));
  return (
    <View style={{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: height * 0.56 }}>
      {[0, 1, 2].map((index) => <Beat key={index} index={index} size={size} />)}
      <Animated.View style={place}>
        <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 20s-8-4.8-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.2 12 20 12 20z" fill={color.red} /></Svg>
      </Animated.View>
    </View>
  );
}

/** A dot for every one of the days */
const Dots = ({ width, height, days }: Size & { days: number }) => {
  const shown = Math.min(days, 60);
  const across = shown > 30 ? 10 : 6;
  const cell = (width - 40) / across;
  return (
    <View style={{ position: 'absolute', left: 20, right: 20, top: height * 0.52, flexDirection: 'row', flexWrap: 'wrap' }}>
      {Array.from({ length: shown }, (_, index) => (
        <Animated.View key={index} entering={FadeIn.delay(300 + index * (1400 / shown)).duration(180)} style={{ width: cell, height: cell, padding: cell * 0.12 }}>
          <Svg width="100%" height="100%" viewBox="0 0 20 20"><Circle cx={10} cy={10} r={9.6} fill="#000" /><Path d="M5.5 10.3L8.7 13.4L14.5 7" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
        </Animated.View>
      ))}
    </View>
  );
};

const RAYS = Array.from({ length: 14 }, (_, index) => {
  const [a, b] = [index, index + 0.5].map((part) => (part / 14) * 2 * Math.PI);
  return `M50 50L${50 + 70 * Math.cos(a)} ${50 + 70 * Math.sin(a)}L${50 + 70 * Math.cos(b)} ${50 + 70 * Math.sin(b)}Z`;
}).join('');
function Burst({ width, height, shape }: Size & { shape: Shape }) {
  const [at, grown] = [useLoop(16_000), useSharedValue(0)];
  useEffect(() => {
    grown.value = withDelay(300, withSpring(1, { duration: 900, dampingRatio: 0.5 }));
  }, []);
  // Out to the corner that is farthest away
  const size = 2 * Math.hypot(width / 2, height * 0.66);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${360 * at.value}deg` }] }));
  const place = useAnimatedStyle(() => ({ transform: [{ scale: grown.value }] }));
  const sign = width * 0.56;
  return (
    <>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: height * 0.66 - size / 2 }, turn]}>
        <Svg width={size} height={size} viewBox="0 0 100 100"><Path d={RAYS} fill="#e07f00" /></Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', width: sign * 1.4, height: sign * 1.4, borderRadius: sign, left: (width - sign * 1.4) / 2, top: height * 0.66 - sign * 0.7, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }, place]}>
        <Icon shape={shape} tint={color.orange} size={sign} />
      </Animated.View>
    </>
  );
}

// ---- What is told, and only what there is

const heavy = (kg: number) => (kg >= 12_000 ? `${one(kg / 6000)} elephants` : kg >= 2800 ? `${one(kg / 1400)} cars` : kg >= 500 ? `${one(kg / 250)} pianos` : '');

function scenesOf(year: Year): Scene[] {
  const { workouts, water, sleep, lifted, heart, weight } = year;
  const [black, white] = ['#000', '#fff'];
  const all: (Scene | false | null | 0)[] = [
    {
      id: 'opening', back: black, ink: white, art: (size) => <Opening {...size} />,
      words: (
        <View style={styles.opening}>
          <Late after={300}><Text style={styles.year}>{year.year}</Text></Late>
          <Late after={900}><Text style={styles.with}>was yours</Text></Late>
        </View>
      ),
    },
    year.steps > 0 && {
      id: 'steps', back: color.green, ink: black, art: (size) => <Walking {...size} />,
      words: (
        <Words ink={black} over="You walked" to={year.steps} unit="steps">
          <Line ink={black}>
            {year.km >= MARATHON * 2 ? `${whole(year.km)} km. That is ${one(year.km / MARATHON)} marathons.` : `${one(year.km)} km on your own two feet.`}
          </Line>
        </Words>
      ),
    },
    year.best && year.best.steps > 0 && {
      id: 'best', back: black, ink: white, art: (size) => <Bars {...size} year={year} />,
      words: (
        <Words ink={white} over="Your biggest day" to={year.best.steps} unit="steps">
          <Text style={[styles.line, { color: color.green }]}>{date(year.best.day)}</Text>
        </Words>
      ),
    },
    water && {
      id: 'water', back: '#03142f', ink: white, art: (size) => <Water {...size} />,
      words: (
        <Words ink={white} over="You drank" to={water.ml / 1000} show={water.ml < 100_000 ? one : whole} unit="litres of water">
          <Line ink={white}>{one(water.ml / water.days / 1000)} litres a day, on the days you logged.</Line>
        </Words>
      ),
    },
    workouts && {
      id: 'workouts', back: color.orange, ink: black, art: (size) => <Jumping shape={ACTIVITIES[workouts.top[0].type].shape} {...size} />,
      words: (
        <Words ink={black} over="You trained" to={workouts.count} unit={workouts.count === 1 ? 'time' : 'times'}>
          <Line ink={black}>{span(workouts.minutes)} of work{workouts.km >= 1 ? `, and ${one(workouts.km)} km on the way` : ''}.</Line>
        </Words>
      ),
    },
    workouts && workouts.top.length > 1 && {
      id: 'top', back: black, ink: white, art: () => null,
      words: (
        <>
          <Late after={0}><Text style={[styles.headline, { color: white }]}>What you did most</Text></Late>
          <View style={styles.top}>
            {workouts.top.map(({ type, count, minutes }, index) => {
              const { name, shape, tint } = ACTIVITIES[type];
              return (
                <Animated.View key={type} entering={FadeInRight.delay(300 + 260 * index).springify().duration(700)} style={[styles.sport, { backgroundColor: tint, marginRight: index * 22 }]}>
                  <Text style={styles.rank}>{index + 1}</Text>
                  <Icon shape={shape} tint="#000" size={34} />
                  <View style={styles.sportText}>
                    <Text style={styles.sportName} adjustsFontSizeToFit numberOfLines={1}>{name}</Text>
                    <Text style={styles.sportTimes} numberOfLines={1}>{plural(count, 'time')} · {span(minutes)}</Text>
                  </View>
                </Animated.View>
              );
            })}
          </View>
        </>
      ),
    },
    lifted && lifted.kg > 0 && {
      id: 'lifted', back: color.violet, ink: black, art: (size) => <Barbell {...size} />,
      words: (
        <Words ink={black} over="You lifted" to={lifted.kg} unit="kilos">
          <Line ink={black}>{heavy(lifted.kg) && `As heavy as ${heavy(lifted.kg)}. `}Your best: {lifted.best[0].exercise}, {setText(lifted.best[0])}.</Line>
        </Words>
      ),
    },
    sleep && {
      id: 'sleep', back: '#120b3c', ink: white, art: (size) => <Night {...size} />,
      words: (
        <Words ink={white} over="You slept" to={sleep.minutes / 60} unit="hours">
          <Line ink={white}>{span(sleep.average)} a night. The longest was {span(sleep.longest.asleep)}, to {date(sleep.longest.day)}.</Line>
        </Words>
      ),
    },
    year.calories > 0 && {
      id: 'calories', back: color.red, ink: black, art: (size) => <Fire {...size} />,
      words: (
        <Words ink={black} over="By moving you burned" to={year.calories} unit="kcal">
          <Line ink={black}>As much as {plural(year.calories / KCAL_PIZZA, 'slice')} of pizza.</Line>
        </Words>
      ),
    },
    heart && {
      id: 'heart', back: black, ink: white, art: (size) => <Heart {...size} />,
      words: (
        <Words ink={white} over="Your heart beat about" to={heart.beats >= 1e6 ? heart.beats / 1e6 : heart.beats} show={heart.beats >= 1e6 ? one : whole} unit={heart.beats >= 1e6 ? 'million times' : 'times'}>
          <Line ink={white}>On {plural(year.days, 'day')} with the watch, {heart.average} a minute on average.</Line>
        </Words>
      ),
    },
    year.rings > 0 && {
      id: 'rings', back: color.cyan, ink: black, art: (size) => <Dots {...size} days={year.rings} />,
      words: (
        <Words ink={black} over="All three rings closed" to={year.rings} unit={year.rings === 1 ? 'day' : 'days'}>
          <Line ink={black}>Of {plural(year.days, 'day')} with {hasWatch() ? 'the watch' : 'the phone'}.</Line>
        </Words>
      ),
    },
    weight && {
      id: 'weight', back: color.leaf, ink: black, art: (size) => <Jumping shape="scale" {...size} />,
      words: (
        <Words ink={black} over={weight.last === weight.first ? 'You kept your weight' : `You went from ${weight.first} kg to`} to={weight.last} show={two} unit="kg">
          {weight.last !== weight.first && <Line ink={black}>{two(Math.abs(weight.last - weight.first))} kg {weight.last < weight.first ? 'less' : 'more'} than at the start.</Line>}
        </Words>
      ),
    },
    {
      id: 'kind', back: color.orange, ink: black,
      art: (size) => <Burst {...size} shape={workouts ? ACTIVITIES[workouts.top[0].type].shape : 'steps'} />,
      words: (
        <>
          <Late after={0}><Text style={[styles.over, { color: black }]}>{year.year} made you</Text></Late>
          <Late after={500}><Text style={[styles.kind, { color: black }]}>{year.kind}</Text></Late>
        </>
      ),
    },
    { id: 'poster', back: black, ink: white, art: () => null, words: null },
  ];
  return all.filter((scene) => !!scene);
}

/** All of it on one picture, to keep or to send */
function Poster({ year }: { year: Year }) {
  const { workouts, water, sleep, lifted } = year;
  const facts: [string, string, string][] = [
    ['Steps', whole(year.steps), color.green],
    ['Walked', `${one(year.km)} km`, color.green],
    ...(water ? [['Water', `${one(water.ml / 1000)} l`, color.blue] as [string, string, string]] : []),
    ...(workouts ? [['Workouts', whole(workouts.count), color.orange], ['Trained', span(workouts.minutes), color.orange]] as [string, string, string][] : []),
    ...(lifted?.kg ? [['Lifted', `${whole(lifted.kg)} kg`, color.violet] as [string, string, string]] : []),
    ...(sleep ? [['A night', span(sleep.average), color.purple] as [string, string, string]] : []),
    ['Burned', `${whole(year.calories)} kcal`, color.red],
    ...(year.rings ? [['Rings closed', plural(year.rings, 'day'), color.red] as [string, string, string]] : []),
  ];
  return (
    <>
      <Svg width={190} height={190} viewBox="0 0 100 100" style={styles.posterRings}>
        {([[45, color.red], [35.5, color.leaf], [26, color.blue]] as const).map(([radius, tint]) => <Path key={tint} d={ring(radius)} stroke={tint} strokeWidth={8} strokeLinecap="round" fill="none" />)}
      </Svg>
      <Text style={styles.posterYear}>{year.year}</Text>
      <Text style={styles.posterKind}>{year.kind}</Text>
      <View style={styles.facts}>
        {facts.map(([name, value, tint]) => (
          <View key={name} style={styles.fact}>
            <Text style={[styles.factName, { color: tint }]}>{name}</Text>
            <Text style={styles.factValue} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.from}>Sticky Shoes · {year.days ? `${plural(year.days, 'day')} with ${hasWatch() ? 'the watch' : 'the phone'}, from ${date(year.from)}` : `from ${date(year.from)}`}</Text>
    </>
  );
}

function Part({ index, now, at, ink }: { index: number; now: number; at: SharedValue<number>; ink: string }) {
  const width = useSharedValue(0);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: (index < now ? 0 : index > now ? -1 : at.value - 1) * width.value }] }));
  return (
    <View style={styles.part} onLayout={({ nativeEvent }) => { width.value = nativeEvent.layout.width; }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: ink, opacity: 0.28 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ink }, place]} />
    </View>
  );
}

/** The year as a show: it plays by itself. A tap goes on, one on the left goes back, and holding it stops the time. */
export function Wrap({ year: number, close }: { year: number; close: () => void }) {
  const data = useData();
  // A sync in the middle of it must not start it again
  const [year] = useState(() => yearOf(data, number));
  const scenes = useMemo(() => scenesOf(year), [year]);
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const at = useSharedValue(0);
  const poster = useRef<ComponentRef<typeof View>>(null);
  const { id, back, ink, art, words } = scenes[index];
  const last = index === scenes.length - 1;

  const go = (by: number) => {
    setIndex((now) => Math.min(scenes.length - 1, Math.max(0, now + by)));
    feel.tick();
  };
  /** Only from the scene whose time is over: a late word of the one before must not skip this one */
  const over = (scene: number) => setIndex((now) => (now === scene ? Math.min(scenes.length - 1, now + 1) : now));
  /**
   * Milliseconds this scene still has, and since when they run. Counted here and never read from `at`: right after it was set
   * to 0 that may still say 1, from the scene before. Then every scene was over at once, and the show raced to its end.
   */
  const time = useRef({ left: TIME, since: 0 });
  const run = () => {
    time.current.since = Date.now();
    // Also with Reduce Motion: this is the time, not a movement
    at.value = withTiming(1, { duration: time.current.left, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished && !last) scheduleOnRN(over, index);
    });
  };
  const hold = () => {
    cancelAnimation(at);
    time.current.left = Math.max(1, time.current.left - (Date.now() - time.current.since));
  };
  useEffect(() => {
    time.current.left = TIME;
    at.value = 0;
    run();
    return () => cancelAnimation(at);
  }, [index]);

  return (
    <View style={[styles.show, { backgroundColor: back }]}>
      <Animated.View key={id} entering={FadeIn.duration(260)} style={[StyleSheet.absoluteFill, { backgroundColor: back }]} pointerEvents="none">
        {art({ width, height })}
        {last ? (
          <View ref={poster} collapsable={false} style={[styles.poster, { paddingTop: top + 44, paddingBottom: bottom + 96 }]}><Poster year={year} /></View>
        ) : (
          <View style={[id === 'opening' ? StyleSheet.absoluteFill : styles.words, id !== 'opening' && { paddingTop: top + 64 }]}>{words}</View>
        )}
      </Animated.View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={last ? 'Back to the start' : 'Next'}
        style={StyleSheet.absoluteFill}
        delayLongPress={260}
        onPressIn={hold}
        onPressOut={run}
        onLongPress={() => {}}
        onPress={({ nativeEvent }) => (nativeEvent.pageX < width * 0.3 ? go(-1) : !last && go(1))}
      />
      <View pointerEvents="box-none" style={[styles.control, { top: top + 6 }]}>
        <View pointerEvents="none" style={styles.parts}>{scenes.map((scene, part) => <Part key={scene.id} index={part} now={index} at={at} ink={ink} />)}</View>
        <Button small title="Done" tint={ink} onPress={close} />
      </View>
      {last && (
        <Animated.View entering={FadeIn.delay(500)} pointerEvents="box-none" style={[styles.share, { bottom: bottom + 24 }]}>
          <Button strong title="Share" onPress={() => void sharePicture(poster, `sticky-shoes-${number}`)} />
          {keepFile && <Button title="Save to photos" onPress={() => void sharePicture(poster, `sticky-shoes-${number}`, true)} />}
          <Button title="Again" onPress={() => { setIndex(0); feel.tick(); }} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  show: { flex: 1, overflow: 'hidden' },
  words: { paddingHorizontal: 22 },
  over: { fontSize: 25, fontWeight: '700', letterSpacing: -0.4 },
  huge: { fontSize: 92, lineHeight: 104, fontWeight: '900', letterSpacing: -4, fontVariant: ['tabular-nums'] },
  kind: { fontFamily: HEADING, fontSize: 66, lineHeight: 66, letterSpacing: -2.6, marginTop: 4 },
  unit: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8, marginTop: -6 },
  line: { fontSize: 21, lineHeight: 27, fontWeight: '600', marginTop: 16 },
  headline: { fontFamily: HEADING, fontSize: 40, lineHeight: 44, letterSpacing: -1.4 },
  opening: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  year: { color: '#fff', fontFamily: HEADING, fontSize: 78, letterSpacing: -3, textAlign: 'center' },
  with: { color: '#fff', fontSize: 25, fontWeight: '700', textAlign: 'center', marginTop: -8 },
  bars: { position: 'absolute', left: 20, right: 20, bottom: 54, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  bar: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 8, overflow: 'hidden' },
  letter: { color: '#8e8e93', fontSize: 13, fontWeight: '700' },
  top: { marginTop: 26, gap: 12, marginHorizontal: -22 },
  sport: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 84, paddingLeft: 22, paddingRight: 18, borderTopRightRadius: 42, borderBottomRightRadius: 42 },
  rank: { width: 32, fontSize: 40, fontWeight: '900', color: '#000' },
  sportText: { flex: 1 },
  sportName: { fontSize: 23, fontWeight: '800', color: '#000', letterSpacing: -0.5 },
  sportTimes: { fontSize: 15, fontWeight: '600', color: '#000' },
  poster: { flex: 1, backgroundColor: '#000', paddingHorizontal: 22 },
  posterRings: { position: 'absolute', right: -56, top: 112 },
  posterYear: { color: '#fff', fontFamily: HEADING, fontSize: 82, lineHeight: 90, letterSpacing: -4 },
  posterKind: { color: '#fff', fontFamily: HEADING, fontSize: 27, letterSpacing: -0.6 },
  facts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', rowGap: 16 },
  fact: { width: '50%', paddingRight: 12 },
  factName: { fontSize: 14, fontWeight: '700' },
  factValue: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  from: { color: '#8e8e93', fontSize: 13, fontWeight: '600' },
  control: { position: 'absolute', left: 14, right: 6, flexDirection: 'row', alignItems: 'center', gap: 4 },
  parts: { flex: 1, flexDirection: 'row', gap: 4 },
  part: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  share: { position: 'absolute', left: 22, right: 22, flexDirection: 'row', justifyContent: 'center', gap: 8 },
});
