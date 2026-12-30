import { Skia } from '@shopify/react-native-skia';
import { native } from '../native';
import { drawWrap, paperOf, type Cut, type Tools } from './draw';
import type { Told } from './facts';
import { RATE, secondsOf } from './time';

const SIZE = { width: 1080, height: 1920 };
/** So many pictures, then the phone gets a moment for everything else */
const AT_ONCE = 4;

/**
 * The wrap as a video. Every picture is drawn for exactly its moment and takes as long as it takes, so none is ever missing, on any phone.
 * `onPart` hears how much is done, from 0 to 1. Gives the address of the video, or null when `stopped` said so.
 */
export async function filmWrap(tools: Tools, told: Told[], name: string, onPart: (part: number) => void, stopped: () => boolean): Promise<string | null> {
  const paper = paperOf(SIZE.width, SIZE.height, 0);
  const surface = Skia.Surface.MakeOffscreen(SIZE.width, SIZE.height);
  if (!surface) throw new Error('The video could not be drawn.');
  const all = told.reduce((sum, { slide }) => sum + secondsOf(slide) * RATE, 0);
  native.filmOpen(name, SIZE.width, SIZE.height, RATE);
  let count = 0;
  let before: Cut | null = null;
  let now: Cut | null = null;
  let clip = 0;
  const forget = (cut: Cut | null) => cut?.image.dispose();
  try {
    for (const [index, { slide }] of told.entries()) {
      clip = slide === 'open' ? 0 : native.clipOpen(slide, slide === 'finish');
      for (let picture = 0; picture < secondsOf(slide) * RATE; picture++) {
        const address: number = clip ? native.clipNext(clip) : 0;
        if (clip && !address) throw new Error('A picture of the wrap is missing.');
        if (address) {
          const image = Skia.Image.MakeImageFromNativeBuffer(BigInt(address));
          Skia.NativeBuffer.Release(BigInt(address));
          forget(now);
          now = { image, width: image.width(), height: image.height() };
        }
        const canvas = surface.getCanvas();
        canvas.save();
        canvas.scale(paper.scale, paper.scale);
        drawWrap(tools, canvas, told, index, picture / RATE, now, before, paper);
        canvas.restore();
        surface.flush();
        const drawn = surface.makeImageSnapshot();
        const buffer = Skia.NativeBuffer.MakeFromImage(drawn) as bigint;
        try {
          native.filmAdd(Number(buffer), count);
        } finally {
          Skia.NativeBuffer.Release(buffer);
          drawn.dispose();
        }
        count++;
        if (count % AT_ONCE === 0) {
          onPart(count / all);
          await new Promise((go) => setTimeout(go, 0));
          if (stopped()) {
            native.filmStop();
            return null;
          }
        }
      }
      if (clip) native.clipClose(clip);
      clip = 0;
      forget(before);
      [before, now] = [now, null];
    }
    return await native.filmDone();
  } catch (error) {
    native.filmStop();
    throw error;
  } finally {
    if (clip) native.clipClose(clip);
    forget(before);
    forget(now);
    surface.dispose();
  }
}
