import { Skia } from '@shopify/react-native-skia';
import { Image } from 'react-native';
import { native } from '../native';
import { CUT, type Tools } from './draw';

let made: Promise<Tools> | null = null;

/** The letters, the icon and what cuts out a figure. The letters are already in the app, so they are not in it twice. */
export const toolsOf = () => (made ??= make().catch((error) => {
  made = null;
  throw error;
}));

async function make(): Promise<Tools> {
  const face = async (file: string) => {
    const address = native.bundled!(file);
    const found = address && Skia.Typeface.MakeFreeTypeFaceFromData(await Skia.Data.fromURI(address));
    if (!found) throw new Error(`The letters ${file} are missing.`);
    return found;
  };
  const [peace, sans, thin, icon] = await Promise.all([
    face('PeaceSans.otf'), face('OpenSauceOne-SemiBold.ttf'), face('OpenSauceOne-Regular.ttf'),
    Skia.Data.fromURI(Image.resolveAssetSource(require('../../assets/icon-small.png'))!.uri).then((data) => Skia.Image.MakeImageFromEncoded(data)),
  ]);
  const cut = Skia.RuntimeEffect.Make(CUT);
  if (!cut) throw new Error('The figures cannot be drawn.');
  return { skia: Skia, faces: { peace, sans, thin }, cut, icon };
}
