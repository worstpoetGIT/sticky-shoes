import { shareAsync } from 'expo-sharing';
import { native } from './native.android';

/** Android's own share sheet of React Native only takes words */
export const sendFile = (address: string) => shareAsync(address);
/** The share sheet of Android has nothing to save with, so there is a button for it */
export const keepFile: ((address: string) => Promise<void>) | null = (address) => native.keepFile(address);
