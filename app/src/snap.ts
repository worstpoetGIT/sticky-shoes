// A photo of a meal, for the one question to Google. It is made small, without the place and time it was taken, and nobody keeps it: neither
// this phone nor our server.
import { ImageFormat, Skia } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { openPhoneSettings } from './permissions';
import { PHONE } from './words';

/** `data`: a JPEG in base64. `address`: the same, to show it */
export type Snap = { data: string; address: string };
/** Google looks at no more than this, on the longer side */
const LONGEST = 1024;

/** Drawn anew, so that nothing but the picture is left of the file */
async function smaller(address: string): Promise<Snap> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(address));
  if (!image) throw new Error('That photo cannot be read.');
  const by = Math.min(1, LONGEST / Math.max(image.width(), image.height()));
  const [width, height] = [Math.round(image.width() * by), Math.round(image.height() * by)];
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('That photo cannot be read.');
  const paint = Skia.Paint();
  surface.getCanvas().drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, width, height), 1, 2, paint);
  surface.flush();
  const data = surface.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 75);
  return { data, address: `data:image/jpeg;base64,${data}` };
}

/** Null: changed their mind */
export async function snap(from: 'camera' | 'photos'): Promise<Snap | null> {
  if (from === 'camera') {
    const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      if (!canAskAgain) openPhoneSettings();
      throw new Error(`Sticky Shoes may not use the camera. Turn it on in the settings of your ${PHONE}.`);
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, exif: false, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible };
  const { assets } = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return assets?.[0] ? smaller(assets[0].uri) : null;
}
