// A photo of a meal, for the one question to Google. It is made small, without the place and time it was taken, and nobody keeps it: neither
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

/** Where the chosen photo is. Null: changed their mind */
async function choose(from: 'camera' | 'photos' | 'files'): Promise<string | null> {
  if (from === 'files') return (await File.pickFileAsync({ mimeTypes: 'image/*' })).result?.uri ?? null;
  if (from === 'camera') {
    const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      if (!canAskAgain) openPhoneSettings();
      throw new Error(`Sticky Shoes may not use the camera. Turn it on in the settings of your ${PHONE}.`);
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const { assets } = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return assets?.[0]?.uri ?? null;
}

export async function snap(from: 'camera' | 'photos' | 'files'): Promise<Snap | null> {
  const address = await choose(from);
  if (!address) return null;
  const data = await smaller(address, LONGEST);
  return { data, address: `data:image/jpeg;base64,${data}` };
}
