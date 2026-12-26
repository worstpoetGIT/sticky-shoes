// What is written in Swift or Kotlin. On Android native.android.ts takes the place of this file.
import { requireNativeModule, requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';
import type { StickyCore } from './core';

export const native = requireNativeModule<StickyCore>('StickyCore');
export const NativeDock = requireNativeView<ViewProps & { selected: number; onChoose: (event: { nativeEvent: { index: number } }) => void }>('StickyCore');
