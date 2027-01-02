// See android/src/main/java/com/stickyshoes/core/StickyCoreModule.kt
import { requireNativeModule, requireNativeView } from 'expo';
import type { ComponentType, Ref } from 'react';
import type { ViewProps } from 'react-native';
import type { StickyCore } from './core';

export type Touch = 'knock' | 'brush' | 'drop';
/** What only the Android edition has, see Track.kt */
type OnAndroid = {
  trackStart(): Promise<void>;
  trackStop(): Promise<void>;
  /** [latitude, longitude, height, accuracy, seconds since 1970] */
  trackTake(): [number, number, number | null, number, number][];
  /** Puts a picture or a video into the photos */
  keepFile(address: string): Promise<void>;
  /** What the finger feels on the dock, see Touch.kt */
  touch(name: Touch): void;
  batteryFree(): boolean;
  batteryAllow(): void;
  addListener(event: 'fixes', tell: () => void): { remove(): void };
};
const module = requireNativeModule<StickyCore & OnAndroid>('StickyCore');

const nothing = async () => {};
const none = async (): Promise<never> => {
  throw new Error('This phone does not have it.');
};
/** For a watch, which only the iPhone edition connects to, or from Apple */
const missing: Partial<Record<keyof StickyCore, unknown>> = {
  stayAwake: nothing,
  maySleep: nothing,
  wakeIn: nothing,
  cancelWake: nothing,
  // Android does it by itself, see background.android.ts
  refreshIn: nothing,
  musicNow: none,
  musicPress: none,
  musicVolume: none,
  musicAllowed: () => false,
  musicAllow: async () => false,
  ring: none,
  quiet: nothing,
};

export const native = new Proxy({} as StickyCore & OnAndroid, {
  get: (_, name) => {
    if (name in missing) return missing[name as keyof StickyCore];
    const own = module[name as keyof typeof module] as unknown;
    return typeof own === 'function' ? own.bind(module) : own;
  },
});
/** The dock of iOS 26. Everyone else gets the bar of Footer.tsx. */
export const NativeDock = (_: { style?: object; selected: number; onChoose: (event: { nativeEvent: { index: number } }) => void }) => null;
/** What lies behind it, blurred and bent, see Glass.kt */
export const NativeGlass: ComponentType<ViewProps> | null = requireNativeView<ViewProps>('StickyCore', 'Glass');
/** Films what is inside of it. `record` gives the address of the video, see FilmView.swift and FilmView.kt. */
export type Filming = { record(seconds: number, name: string): Promise<string> };
export const NativeFilm = requireNativeView<ViewProps & { ref?: Ref<Filming> }>('StickyCore', 'Film') as ComponentType<ViewProps & { ref?: Ref<Filming> }>;
