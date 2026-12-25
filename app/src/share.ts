import { File, Paths } from 'expo-file-system';
import { makeImageFromView } from '@shopify/react-native-skia';
import type { RefObject } from 'react';
import { Alert, Share } from 'react-native';
import { feel } from './haptics';

/** Makes a picture of what `view` shows, and opens the share sheet of the iPhone with it */
export async function sharePicture(view: RefObject<unknown>, name: string) {
  try {
    const picture = await makeImageFromView(view as RefObject<null>);
    if (!picture) throw new Error('The picture could not be made.');
    const file = new File(Paths.cache, `${name}.png`);
    file.create({ overwrite: true });
    await file.write(picture.encodeToBytes());
    await Share.share({ url: file.uri });
  } catch (error) {
    feel.failed();
    Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
  }
}
