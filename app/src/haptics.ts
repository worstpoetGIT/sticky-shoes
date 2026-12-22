import * as Haptics from 'expo-haptics';

const quietly = (play: () => Promise<void>) => () => void play().catch(() => {});

export const feel = {
  tick: quietly(() => Haptics.selectionAsync()),
  press: quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  done: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  failed: quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
