import { File, Paths } from 'expo-file-system';
import { makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { Alert } from 'react-native';
import { feel } from './haptics';
import { keepFile, sendFile } from './send';

/** Makes a picture of what `view` shows, and opens the share sheet of the phone with it. `keep`: into the photos instead. */
export async function sharePicture(view: RefObject<unknown>, name: string, keep = false) {
  try {
    const picture = await makeImageFromView(view as RefObject<null>);
    if (!picture) throw new Error('The picture could not be made.');
    const file = new File(Paths.cache, `${name}.png`);
    file.create({ overwrite: true });
    await file.write(picture.encodeToBytes());
    await handOver(file.uri, keep);
  } catch (error) {
    feel.failed();
    Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
  }
}

export async function handOver(address: string, keep: boolean) {
  if (!keep || !keepFile) return sendFile(address);
  await keepFile(address);
  feel.done();
  Alert.alert('Saved', 'It is in your photos now, under Sticky Shoes.');
}
