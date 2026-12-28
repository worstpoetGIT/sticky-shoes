import { Share } from 'react-native';

/** Opens the share sheet of the phone with a file. On Android send.android.ts takes the place of this file. */
export const sendFile = async (address: string) => void (await Share.share({ url: address }));
/** Saving to the photos is in the share sheet of the iPhone itself */
export const keepFile: ((address: string) => Promise<void>) | null = null;
