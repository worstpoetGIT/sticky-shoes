import * as Haptics from 'expo-haptics';

const quietly = (play: () => Promise<void>) => () => void play().catch(() => {});

export const feel = {
  tick: quietly(() => Haptics.selectionAsync()),
  /** For the dock and the pages that it moves, between only ticks and full strength. The dock of iOS 26 has its own, see Dock.swift. */
  brush: quietly(() => Haptics.selectionAsync()),
  knock: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  drop: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  press: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  done: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  failed: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
