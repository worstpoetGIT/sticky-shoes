// Photos of a meal, up to three for the one question to Google. They are made small, without the place and time they were taken, and nobody keeps them: neither
// this phone nor our server.
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { smaller } from './core';
import { openPhoneSettings } from './permissions';
import { PHONE } from './words';

/** `data`: a JPEG in base64. `address`: the same, to show it */
export type Snap = { data: string; address: string };
/** Google looks at no more than this, on the longer side */
const LONGEST = 1024;

/** Of one meal, also on our server */
export const MOST_PHOTOS = 3;

/** Where the chosen photos are. None: changed their mind */
async function choose(from: 'camera' | 'photos' | 'files', most: number): Promise<string[]> {
  if (from === 'files') {
    const uri = (await File.pickFileAsync({ mimeTypes: 'image/*' })).result?.uri;
    return uri ? [uri] : [];
  }
  if (from === 'camera') {
    const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      if (!canAskAgain) openPhoneSettings();
      throw new Error(`Sticky Shoes may not use the camera. Turn it on in the settings of your ${PHONE}.`);
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const several = { ...options, allowsMultipleSelection: most > 1, selectionLimit: most, orderedSelection: true };
  const { assets } = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(several));
  return (assets ?? []).slice(0, most).map(({ uri }) => uri);
}

export async function snap(from: 'camera' | 'photos' | 'files', most = 1): Promise<Snap[]> {
  const all: Snap[] = [];
  // One after the other: large ones side by side would need a lot of memory
  for (const address of await choose(from, most)) {
    const data = await smaller(address, LONGEST);
    all.push({ data, address: `data:image/jpeg;base64,${data}` });
  }
  return all;
}
