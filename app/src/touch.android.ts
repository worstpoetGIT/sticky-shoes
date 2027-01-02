// Plain vibration of Android is one long hum, the same for all three. See Touch.kt.
import { native } from './native.android';

export const touch = {
  knock: () => native.touch('knock'),
  brush: () => native.touch('brush'),
  drop: () => native.touch('drop'),
};
