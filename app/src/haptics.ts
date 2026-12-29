import * as Haptics from 'expo-haptics';

const quietly = (play: () => Promise<void>) => () => void play().catch(() => {});

export const feel = {
  tick: quietly(() => Haptics.selectionAsync()),
  /** For the dock and the pages that it moves, from soft to strong */
  brush: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
  knock: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)),
  drop: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  press: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  done: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  failed: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
