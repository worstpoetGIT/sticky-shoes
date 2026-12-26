import { Share } from 'react-native';

/** Opens the share sheet of the phone with a file. On Android send.android.ts takes the place of this file. */
export const sendFile = async (address: string) => void (await Share.share({ url: address }));
