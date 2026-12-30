import { Skia } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Image } from 'react-native';
import { drawWrap, paperOf, type Tools } from './draw';
import type { Told } from './facts';
import { secondsOf } from './time';

/** Twice as wide as a story, so that it stays sharp wherever it is sent */
const SIZE = { width: 2160, height: 3840 };

/** The last slide of the wrap as a picture: both of them on the top, all rings closed, and the numbers. From the painting itself, not from the clip. */
export async function lastSlide(tools: Tools, told: Told[], name: string): Promise<string> {
  const painting = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(Image.resolveAssetSource(require('../../assets/wrap-finish.webp'))!.uri));
  const surface = Skia.Surface.MakeOffscreen(SIZE.width, SIZE.height);
  if (!painting || !surface) throw new Error('The picture could not be made.');
  const paper = paperOf(SIZE.width, SIZE.height, 0);
  const canvas = surface.getCanvas();
  canvas.scale(paper.scale, paper.scale);
  const index = told.length - 1;
  drawWrap(tools, canvas, told, index, secondsOf(told[index].slide), { image: painting, width: painting.width(), height: painting.height(), still: true }, null, paper, true);
  surface.flush();
  const drawn = surface.makeImageSnapshot();
  const file = new File(Paths.cache, `${name}.png`);
  file.create({ overwrite: true });
  await file.write(drawn.encodeToBytes());
  for (const one of [drawn, painting, surface]) one.dispose();
  return file.uri;
}
