// How large a sentence may be written, so that all of it fits. Sums only, so that it can be tested without a phone.

/** How wide a letter of the headings is, in the size of the letters. A little more than most sentences need. */
const LETTER = 0.49;
export const LINE = 1.1;

/** Lines that the words need when they are broken like the page does it. A gap follows every word, also the last one of a line. */
export function linesOf(words: string[], size: number, width: number): number {
  let [lines, used] = [1, 0];
  for (const word of words) {
    const wide = (word.length + 1) * LETTER * size;
    if (used && used + wide > width) [lines, used] = [lines + 1, 0];
    used += wide;
  }
  return lines;
}

/** The largest size, up to `wanted`, with which the words fit into `width` and `height` */
export function sizeFor(words: string[], wanted: number, width: number, height: number): number {
  for (let size = wanted; size > 12; size -= 0.5) if (linesOf(words, size, width) * size * LINE <= height) return size;
  return 12;
}
