// Only for the simulator, see .github/workflows/wrap-check.yml: the wrap with invented numbers, once on the screen and once as a video.
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { Tools } from './draw';
import type { Told } from './facts';
import { filmWrap } from './film';
import { Show } from './Show';
import { toolsOf } from './tools';

const TOLD: Told[] = [
  { slide: 'open', digits: ['20', '31'], line: 'this was december.' },
  { slide: 'walk', small: '25 december', steps: 21_340, stepsLine: 'steps, your biggest day', time: '3:04', timeLine: 'hours on the mountain', seal: 'made it to the top • 25 december • ' },
  { slide: 'sleep', small: 'the night after', minutes: 541, seal: 'do not disturb • 26 december • ' },
  { slide: 'steps', small: 'since 20 december', steps: 88_120, km: '70.5 km', kmLine: 'that is 1.7 marathons', seal: '1.7 marathons • 70 kilometres • ' },
  { slide: 'heart', small: '70 beats a minute, on average', beats: 1_209_600, line: 'heartbeats since 20 december, roughly' },
  { slide: 'gym', small: 'three times', time: '2 h 45', count: '3', countLine: 'times in the gym' },
  { slide: 'water', small: '20 bottles in 8 days', litres: 14.8 },
  { slide: 'finish', small: 'sticky shoes 2031', facts: [['88.1k', 'steps'], ['4 days', 'all rings closed'], ['14.8 l', 'water']] },
];

const say = (line: string) => {
  const file = new File(Paths.document, 'wrap-check.txt');
  if (!file.exists) file.create();
  file.write(`${file.textSync()}${line}\n`);
};

export function Check() {
  const [tools, setTools] = useState<Tools | null>(null);
  const filmed = useRef(false);
  const late = useSharedValue({ all: 0, long: 0 });
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const { all, long } = late.value;
    late.value = { all: all + 1, long: long + ((timeSincePreviousFrame ?? 0) > 34 ? 1 : 0) };
  });
  useEffect(() => void toolsOf().then((made) => { say('ready'); setTools(made); }, (error) => say(`failed: ${error}`)), []);
  const film = async () => {
    if (filmed.current || !tools) return;
    filmed.current = true;
    say(`shown: ${JSON.stringify(late.value)}`);
    const began = Date.now();
    try {
      const video = await filmWrap(tools, TOLD, 'wrap-check', () => {}, () => false);
      new File(video!).copy(new File(Paths.document, 'wrap-check.mp4'));
      say(`filmed in ${Math.round((Date.now() - began) / 1000)} s`);
    } catch (error) {
      say(`failed: ${error}`);
    }
    say('done');
  };
  return <View style={styles.all}>{tools && <Show tools={tools} told={TOLD}>{({ over }) => <Then when={over} what={film} />}</Show>}</View>;
}

function Then({ when, what }: { when: boolean; what: () => void }) {
  useEffect(() => {
    if (when) what();
  }, [when]);
  return null;
}

const styles = StyleSheet.create({ all: { flex: 1, backgroundColor: '#3c28dc' } });
