/**
 * How far below the top of the screen a page begins. There is no clock and no battery to keep free, only the camera: `safe` is the room the
 * phone asks for, which is a little more than the camera needs. While scrolling, everything runs up to the very top.
 */
export const topOf = (safe: number) => Math.max(12, safe - 7);
