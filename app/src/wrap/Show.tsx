import { Canvas, Picture, Skia, type SkCanvas, type SkPicture } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFrameCallback, useSharedValue, type FrameInfo } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { native } from '../native';
import { drawWrap, paperOf, type Cut, type Tools } from './draw';
import type { Told } from './facts';
import { pictureAt, PUSH, RATE, secondsOf } from './time';

/** So many pictures wait on the side of the screen, and as many are fetched at once */
const READY = 6;
/** Pictures that the screen may still need for a moment after the next one is there */
const KEEP = 3;

function nothing() {
  const recorder = Skia.PictureRecorder();
  recorder.beginRecording({ x: 0, y: 0, width: 1, height: 1 });
  return recorder.finishRecordingAsPicture();
}

/** What the side of the screen knows. Only used there. `run` counts the jumps: what was fetched for an earlier one comes too late. */
type Stage = {
  run: number;
  index: number;
  t: number;
  /** When the last picture was drawn, in milliseconds. Its own clock: that of the callback begins anew with every change of this page. */
  at: number;
  held: boolean;
  alone: boolean;
  over: boolean;
  shown: number;
  now: Cut | null;
  before: Cut | null;
  waiting: Record<number, number[]>;
  asked: Record<number, boolean>;
  gone: { dispose(): void }[][];
};
type Side = { stickyWrap?: Stage };

const giveBack = (address: number) => {
  'worklet';
  Skia.NativeBuffer.Release(BigInt(address));
};
function empty(stage: Stage) {
  'worklet';
  for (const list of Object.values(stage.waiting)) list.forEach(giveBack);
  stage.waiting = {};
  stage.asked = {};
}
/** To the beginning of a slide. `alone`: it does not push up another one. */
function start(run: number, index: number, alone: boolean) {
  'worklet';
  const side = globalThis as Side;
  const last = side.stickyWrap;
  if (last) empty(last);
  const old = [last?.now, last?.before].filter((cut) => !!cut).map((cut) => cut!.image);
  side.stickyWrap = { run, index, t: 0, at: 0, held: last?.held ?? false, alone, over: false, shown: -1, now: null, before: null, waiting: {}, asked: {}, gone: [...(last?.gone ?? []), old] };
}
function stop() {
  'worklet';
  const side = globalThis as Side;
  const stage = side.stickyWrap;
  if (!stage) return;
  empty(stage);
  for (const one of [...stage.gone.flat(), stage.now?.image, stage.before?.image]) one?.dispose();
  side.stickyWrap = undefined;
}
function give(run: number, index: number, pictures: number[]) {
  'worklet';
  const stage = (globalThis as Side).stickyWrap;
  if (!stage || stage.run !== run || index < stage.index) return pictures.forEach(giveBack);
  stage.waiting[index] = [...(stage.waiting[index] ?? []), ...pictures];
  stage.asked[index] = false;
}
function hold(held: boolean) {
  'worklet';
  const stage = (globalThis as Side).stickyWrap;
  if (stage) stage.held = held;
}

/** Where the bars are, below the camera of the phone */
export const barsAt = (top: number) => {
  'worklet';
  return Math.max(top, 10) + 2;
};
const BAR = { high: 3, apart: 4, edge: 12 };
/** One bar for every slide: those before are full, and the one of now fills up while it runs */
function drawBars(canvas: SkCanvas, count: number, index: number, part: number, width: number, y: number) {
  'worklet';
  const long = (width - 2 * BAR.edge - (count - 1) * BAR.apart) / count;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  for (let bar = 0; bar < count; bar++) {
    const x = BAR.edge + bar * (long + BAR.apart);
    const whole = { rect: { x, y, width: long, height: BAR.high }, rx: BAR.high / 2, ry: BAR.high / 2 };
    paint.setColor(Float32Array.of(1, 1, 1, bar < index ? 1 : 0.32));
    canvas.drawRRect(whole, paint);
    if (bar !== index) continue;
    canvas.save();
    canvas.clipRect({ x, y, width: long * Math.min(1, part), height: BAR.high }, 1, true);
    paint.setColor(Float32Array.of(1, 1, 1, 1));
    canvas.drawRRect(whole, paint);
    canvas.restore();
  }
}

export type Playing = { index: number; go: (by: number) => void; hold: (held: boolean) => void; over: boolean };

/**
 * The wrap, drawn by our app itself on the clock of the display: up to 120 times a second for words, numbers and rings, 60 for the figures.
 * When a picture of a figure is not there yet, all of the slide waits for it, so that the feet never slide over the ground.
 */
export function Show({ tools, told, children }: { tools: Tools; told: Told[]; children: (playing: Playing) => React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const paper = useMemo(() => paperOf(width, height, bottom), [width, height, bottom]);
  const picture = useSharedValue<SkPicture>(useMemo(nothing, []));
  const [index, setIndex] = useState(0);
  const [over, setOver] = useState(false);
  const run = useRef(0);
  const clips = useRef<Record<number, number>>({});

  const openClip = (at: number) => {
    const slide = told[at]?.slide;
    // The two with the flags wave on as long as anybody looks
    if (slide && slide !== 'open' && !clips.current[at]) clips.current[at] = native.clipOpen(slide, slide === 'finish');
  };
  const closeClips = (keep: (at: number) => boolean) => {
    for (const at of Object.keys(clips.current).map(Number)) {
      if (keep(at)) continue;
      native.clipClose(clips.current[at]);
      delete clips.current[at];
    }
  };
  const fetch = (from: number, at: number) => {
    if (from !== run.current) return;
    const clip = clips.current[at];
    scheduleOnUI(give, from, at, clip ? native.clipTake(clip, READY) : []);
  };
  const moved = (from: number, at: number) => {
    if (from !== run.current) return;
    setIndex(at);
    closeClips((one) => one >= at);
    openClip(at + 1);
  };
  const ended = (from: number) => {
    if (from === run.current) setOver(true);
  };
  const jump = (to: number, alone: boolean) => {
    closeClips(() => false);
    run.current++;
    openClip(to);
    openClip(to + 1);
    setIndex(to);
    setOver(false);
    scheduleOnUI(start, run.current, to, alone);
  };

  useEffect(() => {
    jump(0, true);
    return () => {
      run.current++;
      closeClips(() => false);
      scheduleOnUI(stop);
    };
  }, []);

  const draw = useCallback(({ timestamp }: FrameInfo) => {
    'worklet';
    const stage = (globalThis as Side).stickyWrap;
    if (!stage) return;
    const last = stage.index === told.length - 1;
    // After a pause of the app it goes on where it was
    let t = stage.t + (stage.held ? 0 : Math.min(0.05, (stage.at ? timestamp - stage.at : 0) / 1000));
    stage.at = timestamp;
    if (!last && t >= secondsOf(told[stage.index].slide)) {
      t -= secondsOf(told[stage.index].slide);
      stage.gone.push(stage.before ? [stage.before.image] : []);
      for (const address of stage.waiting[stage.index] ?? []) giveBack(address);
      delete stage.waiting[stage.index];
      stage.index++;
      stage.alone = false;
      [stage.before, stage.now, stage.shown] = [stage.now, null, -1];
      scheduleOnRN(moved, stage.run, stage.index);
    }
    const { slide } = told[stage.index];
    const old: { dispose(): void }[] = [];
    if (slide !== 'open') {
      const wanted = pictureAt(t);
      const waiting = stage.waiting[stage.index] ?? [];
      let address = 0;
      while (stage.shown < wanted && waiting.length) {
        if (address) giveBack(address);
        address = waiting.shift()!;
        stage.shown++;
      }
      if (address) {
        const image = Skia.Image.MakeImageFromNativeBuffer(BigInt(address));
        giveBack(address);
        if (stage.now) old.push(stage.now.image);
        stage.now = { image, width: image.width(), height: image.height() };
      }
      // Nothing goes on without its figure
      if (stage.shown < wanted) t = Math.max(0, Math.min(t, (stage.shown + 0.98) / RATE));
    }
    for (const at of [stage.index, stage.index + 1]) {
      if (at < told.length && told[at].slide !== 'open' && !stage.asked[at] && (stage.waiting[at]?.length ?? 0) < READY) {
        stage.asked[at] = true;
        scheduleOnRN(fetch, stage.run, at);
      }
    }
    if (stage.before && t > PUSH) {
      old.push(stage.before.image);
      stage.before = null;
    }
    stage.t = t;
    // Not a single moment without the figure at the very beginning
    if (slide !== 'open' && !stage.now) return;

    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording({ x: 0, y: 0, width, height });
    canvas.save();
    canvas.scale(paper.scale, paper.scale);
    canvas.translate((width / paper.scale - 360) / 2, 0);
    drawWrap(tools, canvas, told, stage.index, t, stage.now, stage.before, paper, stage.alone);
    canvas.restore();
    drawBars(canvas, told.length, stage.index, t / secondsOf(slide), width, barsAt(top));
    const drawn = recorder.finishRecordingAsPicture();
    old.push(picture.value);
    picture.value = drawn;
    stage.gone.push(old);
    while (stage.gone.length > KEEP) for (const one of stage.gone.shift()!) one.dispose();
    if (last && !stage.over && t >= secondsOf(slide)) {
      stage.over = true;
      scheduleOnRN(ended, stage.run);
    }
  }, [tools, told, paper, width, height, top]);
  useFrameCallback(draw);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none"><Picture picture={picture} /></Canvas>
      {children({
        index,
        over,
        go: (by) => jump(Math.min(told.length - 1, Math.max(0, index + by)), true),
        hold: (held) => scheduleOnUI(hold, held),
      })}
    </View>
  );
}
