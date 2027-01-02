// On Android touch.android.ts takes the place of this file.
import * as Haptics from 'expo-haptics';

const hit = (style: Haptics.ImpactFeedbackStyle) => () => void Haptics.impactAsync(style).catch(() => {});

export const touch = {
  knock: hit(Haptics.ImpactFeedbackStyle.Light),
  brush: () => void Haptics.selectionAsync().catch(() => {}),
  drop: hit(Haptics.ImpactFeedbackStyle.Medium),
};
