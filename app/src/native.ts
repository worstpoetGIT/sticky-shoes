// What is written in Swift or Kotlin. On Android native.android.ts takes the place of this file.
import { requireNativeModule, requireNativeView } from 'expo';
import type { ComponentType, Ref } from 'react';
import type { ViewProps } from 'react-native';
import type { StickyCore } from './core';

export const native = requireNativeModule<StickyCore>('StickyCore');
export const NativeDock = requireNativeView<ViewProps & { selected: number; onChoose: (event: { nativeEvent: { index: number } }) => void }>('StickyCore');
/** Only on Android: the iPhone has glass of its own */
export const NativeGlass: ComponentType<ViewProps> | null = null;
/** Films what is inside of it. `record` gives the address of the video, see FilmView.swift and FilmView.kt. */
export type Filming = { record(seconds: number, name: string): Promise<string> };
export const NativeFilm = requireNativeView<ViewProps & { ref?: Ref<Filming> }>('StickyCore', 'Film') as ComponentType<ViewProps & { ref?: Ref<Filming> }>;
