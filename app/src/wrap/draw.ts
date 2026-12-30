// The slides of the wrap, drawn anew for every picture: words, numbers, ground, stamps and rings by themselves, and into them the figures of
// the clips. One function for the screen, for the picture that is shared and for the tests, which run without a phone. On a paper 360 wide.
import type { SkCanvas, SkFont, SkImage, Skia as Api, SkPaint, SkRuntimeEffect, SkTypeface } from '@shopify/react-native-skia';
import { LINES } from '../signed.ts';
import type { Told } from './facts';
import { clamp, type Figure, inOut, LAPS, lapsAt, lerp, out, ownTime, pace, PUSH, secondsOf, seg } from './time.ts';

type Skia = typeof Api;
export type Faces = { peace: SkTypeface; sans: SkTypeface; thin: SkTypeface };
export type Tools = { skia: Skia; faces: Faces; cut: SkRuntimeEffect; icon: SkImage | null };
/** A picture out of a clip: on its left the colours, on its right the shape. `still`: a whole painting without ground, as large as it was painted. */
export type Cut = { image: SkImage; width: number; height: number; still?: boolean };

/** Where a figure is in its original picture, `of` how wide that is. The same numbers as when the clips were made. */
const BOX: Record<Figure, { of: number; x: number; y: number; w: number; h: number }> = {
  walk: { of: 720, x: 8, y: 152, w: 704, h: 1032 },
  sleep: { of: 720, x: 0, y: 392, w: 720, h: 528 },
  steps: { of: 720, x: 24, y: 144, w: 656, h: 1040 },
  heart: { of: 1080, x: 176, y: 48, w: 704, h: 1182 },
  gym: { of: 720, x: 256, y: 32, w: 320, h: 912 },
  water: { of: 720, x: 56, y: 136, w: 624, h: 1048 },
  finish: { of: 720, x: 32, y: 24, w: 656, h: 936 },
};
/** Every colour deep and calm, words and lines only a lighter tint of it */
const TINT = {
  open: { bg: '#3c28dc', l: '#7f8dff', d: '#3220bd', dd: '#2a1aa3', floor: '#3c28dc' },
  walk: { bg: '#3c28dc', l: '#7f8dff', d: '#3220bd', dd: '#2a1aa3', floor: '#2a1aa3' },
  steps: { bg: '#1f5c4d', l: '#7fc4a6', d: '#184a3e', dd: '#123a31', floor: '#123a31' },
  sleep: { bg: '#1b1a4b', l: '#6a6ad0', d: '#15143b', dd: '#15143b', floor: '#1b1a4b' },
  gym: { bg: '#7a2f3b', l: '#d98a8c', d: '#62242f', dd: '#62242f', floor: '#62242f' },
  heart: { bg: '#5b2a6e', l: '#b98ad0', d: '#48205a', dd: '#48205a', floor: '#5b2a6e' },
  water: { bg: '#17607d', l: '#7cc3dc', d: '#114b63', dd: '#0d3d51', floor: '#0d3d51' },
  finish: { bg: '#3c28dc', l: '#8f9bff', d: '#3220bd', dd: '#24168f', floor: '#24168f' },
};
/** The same shades as in Rings.tsx, from dark to vibrant */
const RINGS = [
  { shades: ['#b51319', '#cc181d', '#f02424', '#ff3333'], track: '#360d0f' },
  { shades: ['#269926', '#2aad2a', '#2ed62e', '#33eb33'], track: '#0c2a0c' },
  { shades: ['#1487ff', '#1195ff', '#06adff', '#00bcff'], track: '#0a2142' },
];
const WHITE = '#ffffff';
/** Everything stands this much higher than it was designed: room for who made it */
const UP = 36;
const HOURS = 60;

/** The clip without its ground. Its colours already know how much of a point is there. */
export const CUT = `
uniform shader image;
uniform float2 size;
half4 main(float2 p) {
  p.x = min(p.x, size.x - 0.6);
  half3 c = image.eval(p).rgb;
  half a = clamp((image.eval(p + float2(size.x, 0)).g - 0.03) * 1.05, 0, 1);
  return half4(min(c, half3(a)), a);
}`;

/** The first `top` and the last `below` are what a phone is higher than 16:9, above and under the design */
export type Paper = { height: number; top: number; below: number };

/**
 * Draws the moment `t` of slide `index`. While it pushes the last one up, that one goes on. `now` and `before` are the pictures of their
 * figures. `alone`: nothing is pushed up. The canvas is already so large that the paper is 360 wide.
 */
export function drawWrap(tools: Tools, canvas: SkCanvas, told: Told[], index: number, t: number, now: Cut | null, before: Cut | null, paper: Paper, alone = false) {
  'worklet';
  const { skia, faces, cut, icon } = tools;
  const fill: SkPaint = skia.Paint();
  fill.setAntiAlias(true);
  const line: SkPaint = skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(1); // stroke
  line.setStrokeCap(1); // round
  line.setStrokeJoin(1);
  // How much of what comes next is there
  let there = 1;
  const color = (hex: string, much: number) => {
    const at = (from: number) => Number.parseInt(hex.slice(from, from + 2), 16) / 255;
    return Float32Array.of(at(1), at(3), at(5), much * there);
  };
  const mix = (a: string, b: string, part: number) =>
    `#${[1, 3, 5].map((from) => Math.round(lerp(Number.parseInt(a.slice(from, from + 2), 16), Number.parseInt(b.slice(from, from + 2), 16), part)).toString(16).padStart(2, '0')).join('')}`;
  const fading = (much: number, what: () => void) => {
    const was = there;
    there *= much;
    if (there > 0.002) what();
    there = was;
  };
  const moved = (place: () => void, what: () => void) => {
    canvas.save();
    place();
    what();
    canvas.restore();
  };
  const rect = (x: number, y: number, w: number, h: number, tint: string, much = 1) => {
    fill.setColor(color(tint, much));
    canvas.drawRect({ x, y, width: w, height: h }, fill);
  };
  const shape = (d: string, tint: string, much = 1) => {
    const path = skia.Path.MakeFromSVGString(d);
    if (!path) return;
    fill.setColor(color(tint, much));
    canvas.drawPath(path, fill);
  };
  const stroke = (d: string, tint: string, wide: number, much = 1) => {
    const path = skia.Path.MakeFromSVGString(d);
    if (!path) return;
    line.setStrokeWidth(wide);
    line.setColor(color(tint, much));
    canvas.drawPath(path, line);
  };
  const dot = (x: number, y: number, r: number, tint: string, much = 1) => {
    fill.setColor(color(tint, much));
    canvas.drawCircle(x, y, r, fill);
  };
  const round = (x: number, y: number, r: number, tint: string, wide: number, much = 1) => {
    line.setStrokeWidth(wide);
    line.setColor(color(tint, much));
    canvas.drawCircle(x, y, r, line);
  };
  const oval = (x: number, y: number, rx: number, ry: number, much: number) => {
    fill.setColor(color('#000000', much));
    canvas.drawOval({ x: x - rx, y: y - ry, width: 2 * rx, height: 2 * ry }, fill);
  };
  /** Letters stand exactly where they belong, not on whole pixels */
  const exact = (font: SkFont) => {
    font.setSubpixel(true);
    font.setLinearMetrics(true);
    font.setHinting(0);
  };
  /** `apart`: how much closer or farther the letters stand than they are made. `side`: 0 begins at x, 0.5 has it in the middle, 1 ends there. */
  const text = (said: string, x: number, y: number, size: number, tint: string, face: SkTypeface, apart = 0, side = 0, much = 1) => {
    const font: SkFont = skia.Font(face, size);
    exact(font);
    const glyphs = font.getGlyphIDs(said);
    const widths = font.getGlyphWidths(glyphs);
    let at = 0;
    const places = glyphs.map((_, place) => {
      const here = at;
      at += widths[place] + apart;
      return { x: here, y: 0 };
    });
    fill.setColor(color(tint, much));
    canvas.drawGlyphs(glyphs, places, x - at * side, y, font, fill);
  };
  const say = (said: string, x: number, y: number, size: number, tint: string, side = 0) => text(said, x, y, size, tint, faces.sans, 0, side);
  /** Comes up from below */
  const rise = (t: number, at: number, far: number, what: () => void) => {
    if (t < at) return;
    const p = out(seg(t, at, at + 0.5));
    fading(p, () => moved(() => canvas.translate(0, (1 - p) * far), what));
  };

  const words = (t: number, list: string[], y: number, size: number, tint: string, at = 1.15) =>
    list.forEach((word, place) => {
      const p = out(seg(t, at + place * 0.13, at + place * 0.13 + 0.55));
      fading(p, () => text(word, 16, y + place * size * 0.98 + (1 - p) * 34, size, tint, faces.peace, -size * 0.045));
    });
  const small = (t: number, said: string, tint: string, at = 0.95) => fading(seg(t, at, at + 0.4), () => say(said, 20, 62, 14.5, tint));
  const fact = (t: number, at: number, x: number, big: string, under: string, side = 0) =>
    rise(t, at, 16, () => {
      text(big, x, 583, 40, WHITE, faces.peace, -1.4, side);
      say(under, x + (side ? -1 : 1), 602, 13.5, WHITE, side);
    });
  const count = (to: number, t: number, from: number, until: number) => to * out(seg(t, from, until));

  /** Thin lines only: two circles, words in light letters, and the outline of our sole */
  const stamp = (t: number, at: number, x: number, y: number, said: string, tint: string, size = 0.8) => {
    if (t < at) return;
    const p = seg(t, at, at + 0.5);
    fading(p, () =>
      moved(() => {
        canvas.translate(x, y);
        canvas.rotate(-12 + t * 4, 0, 0);
        canvas.scale(size * lerp(1.25, 1, out(p)), size * lerp(1.25, 1, out(p)));
      }, () => {
        round(0, 0, 51, tint, 1.5);
        round(0, 0, 30, tint, 1.5);
        const font: SkFont = skia.Font(faces.thin, 10.4);
        exact(font);
        const glyphs = font.getGlyphIDs(said);
        const widths = font.getGlyphWidths(glyphs);
        // All around once, whatever it says
        const apart = (233 - widths.reduce((sum, width) => sum + width, 0)) / glyphs.length;
        let far = 0;
        const turned = glyphs.map((_, place) => {
          const turn = (far + widths[place] / 2) / 37.5;
          far += widths[place] + apart;
          const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
          return skia.RSXform(cos, sin, 37.5 * sin - (widths[place] / 2) * cos, -37.5 * cos - (widths[place] / 2) * sin);
        });
        fill.setColor(color(tint, 1));
        canvas.drawTextBlob(skia.TextBlob.MakeFromRSXformGlyphs(glyphs, turned, font), 0, 0, fill);
        moved(() => {
          canvas.rotate(24, 0, 0);
          canvas.scale(0.225, 0.225);
        }, () => sole(tint, 6.6, [-62, -40, -18], 24));
      }));
  };
  const sole = (tint: string, wide: number, waves: number[], half: number) => {
    stroke('M0 -100C34 -100 46 -66 42 -30C39 -6 28 4 27 12L-27 12C-30 -4 -42 -12 -44 -34C-47 -70 -32 -100 0 -100Z', tint, wide);
    stroke('M27 32C34 62 26 100 -2 100C-30 100 -36 66 -29 32Z', tint, wide);
    for (const y of waves) stroke(`M${-half} ${y}Q${-half / 2} ${y - 10} 0 ${y}T${half} ${y}`, tint, wide);
  };

  /** `w`: how wide its whole original picture is here */
  const figure = (name: Figure, picture: Cut | null, x: number, y: number, w: number) => {
    if (!picture) return;
    if (picture.still) {
      const paint = skia.Paint();
      paint.setAlphaf(there);
      canvas.drawImageRectCubic(picture.image, { x: 0, y: 0, width: picture.width, height: picture.height }, { x, y, width: w, height: (w * picture.height) / picture.width }, 1 / 3, 1 / 3, paint);
      return;
    }
    const box = BOX[name];
    const size = w / box.of;
    const half = picture.width / 2;
    moved(() => {
      canvas.translate(x + box.x * size, y + box.y * size);
      canvas.scale((box.w * size) / half, (box.h * size) / picture.height);
    }, () => {
      const paint = skia.Paint();
      const whole = picture.image.makeShaderCubic(0, 0, 1 / 3, 1 / 3);
      const shader = cut.makeShaderWithChildren([half, picture.height], [whole]);
      paint.setAlphaf(there);
      paint.setShader(shader);
      canvas.drawRect({ x: 0, y: 0, width: half, height: picture.height }, paint);
      // Each holds on to a large picture, and there are sixty of them a second
      for (const done of [paint, shader, whole]) done.dispose();
    });
  };

  const { below } = paper;
  /** Far below what is seen of it, on every phone */
  const DEEP = 660 + below + 60;

  const slides = {
    open(t: number, told: Extract<Told, { slide: 'open' }>) {
      const c = TINT.open;
      if (icon) {
        ([[330, 96, 96, 14], [10, 470, 78, -18]] as const).forEach(([x, y, size, turn], place) => {
          const paint = skia.Paint();
          paint.setAlphaf(0.8);
          paint.setImageFilter(skia.ImageFilter.MakeBlur(2.6, 2.6, 3, null));
          moved(() => {
            canvas.translate(x + Math.sin(t * 0.5 + place) * 5, y + Math.sin(t * 0.9 + place * 2) * 9);
            canvas.rotate(turn + t * 3, 0, 0);
            canvas.saveLayer(paint);
          }, () => {
            const all = { x: -size / 2, y: -size / 2, width: size, height: size };
            canvas.clipRRect({ rect: all, rx: size * 0.225, ry: size * 0.225 }, 1, true);
            canvas.drawImageRectCubic(icon, { x: 0, y: 0, width: icon.width(), height: icon.height() }, all, 1 / 3, 1 / 3, null);
            canvas.restore();
          });
        });
      }
      const gone = inOut(seg(t, 1.3, 1.9));
      fading(1 - gone, () =>
        moved(() => {
          canvas.translate(180, lerp(-260 - paper.top, 320, out(seg(t, 0.1, 0.7))) - gone * 60);
          canvas.scale(2.25, 2.25);
        }, () => sole(c.l, 1.5, [-66, -46, -26, -6], 26)));
      if (t > 1.35) words(t - 1.35, told.digits, 236, 204, c.l, 0);
      rise(t, 2, 26, () => say('stuck to your shoes.', 20, 560, 20, WHITE));
      rise(t, 2.2, 26, () => say(told.line, 20, 586, 20, c.l));
    },

    walk(t: number, told: Extract<Told, { slide: 'walk' }>, picture: Cut | null) {
      const c = TINT.walk;
      const far = (pace('walk', t) * 535) / 1.55;
      const steep = Math.tan((17 * Math.PI) / 180);
      const ground = (x: number) => 536 - x * steep;
      small(t, told.small, c.l);
      words(t, ['you', 'went up.'], 136, 74, c.l);
      const ridge = (base: number, high: number, apart: number, speed: number, tint: string) => {
        let d = `M-20 ${DEEP}`;
        for (let place = -1; place < 9; place++) {
          const x = place * apart - ((far * speed) % (apart * 2));
          d += `L${x} ${base + (place % 2 ? 0 : high) - x * 0.1}`;
        }
        shape(`${d}L460 ${DEEP}Z`, tint);
      };
      ridge(360, -88, 120, 0.12, '#3725cf');
      ridge(440, -70, 92, 0.3, c.d);
      shape(`M-10 ${ground(-10)}L380 ${ground(380)}V${DEEP}H-10Z`, c.dd);
      stroke(`M-10 ${ground(-10)}L380 ${ground(380)}`, c.l, 1.5, 0.8);
      for (let place = 0; place < 7; place++) {
        const x = ((((place * 83 - far * 1.55) % 560) + 560) % 560) - 90;
        moved(() => {
          canvas.translate(x, ground(x) + 4);
          canvas.rotate(-17, 0, 0);
        }, () => {
          shape('M-16 6L-10 -7L4 -10L16 -1L18 6Z', c.dd);
          shape('M-10 -7L4 -10L2 6L-6 6Z', '#4a36ea');
        });
      }
      stamp(t, 2.5, 314, 270, told.seal, c.l);
      const left = 165 * (1 - pace('walk', t));
      moved(() => {
        canvas.translate(-left, left * steep);
        canvas.rotate(-7, 150, 500);
      }, () => figure('walk', picture, -6, 40, 316));
      fact(t, 2.4, 20, Math.round(count(told.steps, t, 1.2, 2.6)).toLocaleString('en'), told.stepsLine);
      fact(t, 3.1, 340, told.time, told.timeLine, 1);
    },

    sleep(t: number, told: Extract<Told, { slide: 'sleep' }>, picture: Cut | null) {
      const c = TINT.sleep;
      for (let star = 0; star < 22; star++) {
        const y = (((star * 53) % 300) * (300 + paper.top)) / 300 - paper.top;
        dot((star * 97) % 360, y, 0.7 + ((star * 7) % 3) * 0.35, c.l, Math.max(0, 0.35 + 0.35 * Math.sin(t * 1.6 + star)));
      }
      small(t, told.small, c.l);
      words(t, ['and then', 'nothing.'], 128, 76, c.l);
      figure('sleep', picture, 0, 28, 360);
      if (t > 3.9) {
        for (const place of [0, 1]) {
          const part = (t * 0.34 + place * 0.5) % 1;
          fading(Math.sin(part * Math.PI) * 0.9, () => text('z', 70 + part * 52 + Math.sin(part * 7) * 5, 296 - part * 66, 15 + part * 20, c.l, faces.peace));
        }
      }
      stamp(t, 3.6, 308, 262, told.seal, c.l);
      const minutes = Math.round(count(told.minutes, t, 2.9, 4.4));
      fact(t, 4.1, 20, `${Math.floor(minutes / HOURS)} h ${minutes % HOURS}`, 'of sleep, your longest night');
    },

    steps(t: number, told: Extract<Told, { slide: 'steps' }>, picture: Cut | null) {
      const c = TINT.steps;
      const far = (pace('steps', t) * 435) / 1.75;
      const within = (value: number, whole: number) => ((value % whole) + whole) % whole;
      small(t, told.small, c.l);
      words(t, ['you', 'walked.'], 140, 92, c.l);
      [92, 130, 74, 150, 104, 84, 120].forEach((high, house) => {
        const x = within(house * 86 - far * 0.34, 602) - 110;
        rect(x, 470 - high, 66, high, c.d);
        for (let row = 0; row < Math.floor(high / 28); row++) {
          for (const place of [0, 1]) {
            const dark = (house * 3 + row * 5 + place) % 4;
            rect(x + 13 + place * 24, 470 - high + 14 + row * 27, 13, 14, dark ? c.bg : c.l, dark ? 1 : 0.55);
          }
        }
      });
      for (let lamp = 0; lamp < 3; lamp++) {
        const x = within(lamp * 190 - far * 0.8, 570) - 100;
        stroke(`M${x} 478V356Q${x} 342 ${x + 16} 342H${x + 26}`, c.dd, 5);
        shape(`M${x + 18} 344h20l4 8h-28z`, c.l, 0.8);
      }
      rect(0, 470, 360, DEEP - 470, c.dd);
      rect(0, 470, 360, 7, c.l, 0.45);
      for (let dash = 0; dash < 6; dash++) shape(`M${within(dash * 92 - far * 1.75, 552) - 90} 536h46l-7 7h-46z`, c.l, 0.75);
      const left = 165 * (1 - pace('steps', t));
      oval(146 - left, 511.5, 82, 5, 0.26);
      stamp(t, 2.4, 312, 284, told.seal, c.l);
      figure('steps', picture, 6 - left, 84, 272);
      fact(t, 2.2, 20, Math.round(count(told.steps, t, 1, 2.6)).toLocaleString('en'), 'steps');
      fact(t, 2.9, 340, told.km, told.kmLine, 1);
    },

    heart(t: number, told: Extract<Told, { slide: 'heart' }>, picture: Cut | null) {
      const c = TINT.heart;
      const beat = 47 / 60;
      const part = (ownTime('heart', t) % beat) / beat;
      // He goes on below the edge, also on a phone that is higher
      const w = (490 * (558 + below)) / 558;
      const [left, top, size] = [-38 - (w - 490) / 2, 128, w / 720];
      words(t, ['it never', 'stopped.'], 122, 66, c.l);
      small(t, told.small, c.l);
      figure('heart', picture, left, top, w);
      // From the pulse at the wrist, round the elbow and over the shoulder to the heart
      const way = [[178, 350], [175, 410], [177, 470], [190, 514], [214, 498], [234, 452], [250, 396], [278, 346], [334, 352], [412, 425]].map(([x, y]) => [left + x * size, top + y * size]);
      const at = (along: number) => {
        const place = Math.min(way.length - 2, Math.floor(along * (way.length - 1)));
        const v = along * (way.length - 1) - place;
        const [a, b, d, e] = [way[Math.max(0, place - 1)], way[place], way[place + 1], way[Math.min(way.length - 1, place + 2)]];
        return [0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * v + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * v * v + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * v ** 3));
      };
      const along = (from: number, to: number) => {
        const [a, b] = [clamp(from), clamp(to)];
        const parts = Math.max(2, Math.ceil((b - a) * 60));
        return b - a < 0.004 ? '' : `M${Array.from({ length: parts + 1 }, (_, place) => at(a + ((b - a) * place) / parts).join(' ')).join('L')}`;
      };
      fading(seg(t, 0.7, 1.3), () => {
        stroke(along(0, 1), WHITE, 1.3, 0.3);
        const tail = part < 0.8 ? along(part / 0.8 - 0.26, part / 0.8) : '';
        if (tail) {
          stroke(tail, WHITE, 4.6, 0.95);
          const [x, y] = at(clamp(part / 0.8));
          dot(x, y, 4.4, WHITE);
        }
        const [x, y] = way[0];
        for (const later of [0, 0.5]) round(x, y, 4 + ((part + later) % 1) * 15, WHITE, 1.3, (1 - ((part + later) % 1)) * 0.75);
        dot(x, y, 3.6, WHITE);
      });
      const beats = count(told.beats, t, 2.1, 3.4);
      fact(t, 2.1, 20, told.beats >= 1e6 ? `${(Math.round(beats / 1e5) / 10).toFixed(1)} million` : (Math.round(beats / 1000) * 1000).toLocaleString('en'), told.line);
    },

    gym(t: number, told: Extract<Told, { slide: 'gym' }>, picture: Cut | null) {
      const c = TINT.gym;
      small(t, told.small, c.l);
      words(t, ['you', 'carried', 'things.'], 136, 80, c.l);
      moved(() => canvas.translate(0, -15), () => {
        // A rack at the wall, only a shade darker than it
        const [metal, iron] = ['#692833', '#5c222c'];
        shape('M18 402h5v104h-5zM337 402h5v104h-5z', metal);
        [430, 474].forEach((y, row) => {
          rect(14, y + 10, 332, 5, metal);
          for (let place = 0; place < 9 - row; place++) {
            const [x, z] = [38 + (place * 284) / (8 - row), 9 + row * 2];
            shape(`M${x - z} ${y}l${z * 0.5} ${-z * 0.9}h${z}l${z * 0.5} ${z * 0.9}l${-z * 0.5} ${z * 0.9}h${-z}z`, iron);
          }
        });
        rect(0, 505, 360, DEEP - 470, c.d);
        rect(0, 505, 360, 2, c.l, 0.3);
        shape('M28 566L62 517H306L340 566Z', '#4c1a24');
        shape('M28 566H340V570H28Z', '#3b131b');
        oval(193, 529.5, 31, 4.2, 0.42);
        oval(173, 551.5, 45, 5.2, 0.5);
        oval(150, 549, 78, 8, 0.16);
      });
      stamp(t, 2.5, 308, 366, 'up and down • up and down • up and down • ', c.l, 0.74);
      figure('gym', picture, -8, 57, 372);
      fact(t, 2.1, 20, told.time, 'with the heavy stuff');
      fact(t, 2.7, 340, told.count, told.countLine, 1);
    },

    water(t: number, told: Extract<Told, { slide: 'water' }>, picture: Cut | null) {
      const c = TINT.water;
      const high = lerp(640 + below, 500, inOut(seg(t, 0.4, 3.4)));
      const wave = (lower: number, speed: number, tint: string, much: number) =>
        shape(`M-10 ${DEEP}V${high + lower}${Array.from({ length: 40 }, (_, place) => `L${place * 10 - 10} ${high + lower + Math.sin(place * 0.34 + t * speed) * 5}`).join('')}V${DEEP}Z`, tint, much);
      small(t, told.small, c.l);
      words(t, ['you drank', 'a lake.'], 128, 70, c.l);
      wave(-14, 1.7, c.d, 1);
      stamp(t, 2.5, 312, 236, 'please hydrate • please hydrate • ', c.l);
      const left = 175 * (1 - pace('water', t));
      oval(176 - left, 553, 96, 6, 0.26);
      figure('water', picture, 12 - left, 88, 300);
      wave(34, -2.1, c.dd, 0.94);
      for (let bubble = 0; bubble < 5; bubble++) {
        const part = (t * 0.26 + bubble * 0.21) % 1;
        round(40 + bubble * 72, 640 - part * (600 - high), 2 + (bubble % 3) * 1.6, c.l, 1.2, 0.6 * (1 - part));
      }
      fact(t, 2.1, 20, `${count(told.litres, t, 0.9, 2.8).toFixed(1)} litres`, 'of water');
    },

    finish(t: number, told: Extract<Told, { slide: 'finish' }>, picture: Cut | null) {
      const c = TINT.finish;
      fading(seg(t, 0.55, 0.95), () => {
        const wide = 346 * 0.095;
        RINGS.forEach(({ shades, track }, ring) => {
          const r = 173 - wide / 2 - ring * wide * 1.14;
          const arc = (part: number, tint: string) => {
            if (part <= 0) return;
            // Open at the bottom, clockwise from the left
            const [from, long] = [Math.PI * 1.25, Math.PI * 1.5 * clamp(part, 0.0005)];
            const on = (turn: number) => `${180 + r * Math.sin(turn)} ${346 - r * Math.cos(turn)}`;
            const path = skia.Path.MakeFromSVGString(`M${on(from)}A${r} ${r} 0 ${long > Math.PI ? 1 : 0} 1 ${on(from + long)}`);
            if (!path) return;
            line.setStrokeWidth(wide);
            line.setColor(color(tint, 1));
            canvas.drawPath(path, line);
          };
          const shade = (lap: number) => {
            const v = clamp(lap / (LAPS - 1)) * 3;
            const place = Math.min(2, Math.floor(v));
            return mix(shades[place], shades[place + 1], v - place);
          };
          const done = lapsAt(ring, t);
          const whole = Math.floor(done);
          arc(1, track);
          if (whole > 0) arc(1, shade(whole - 1));
          arc(done - whole, shade(Math.min(LAPS - 1, whole)));
        });
      });
      small(t, told.small, c.l, 0.8);
      words(t, ['made it.'], 132, 86, c.l, 1);
      figure('finish', picture, 31, 158, 297);
      rect(0, 553, 360, DEEP - 553, c.dd);
      told.facts.forEach(([big, under], place, all) => {
        // One on the left, one on the right, and a third between them
        const side = all.length === 1 ? 0.5 : place / (all.length - 1);
        rise(t, 2.6 + place * 0.3, 12, () => {
          text(big, 20 + side * 320, 586, 26, WHITE, faces.peace, -0.6, side);
          say(under, 20 + side * 320, 602, 12, c.l, side);
        });
      });
    },
  };

  /** Who made this, at the bottom of every slide */
  const signed = (slide: Told['slide']) => {
    const c = TINT[slide];
    const over = slide === 'heart';
    if (!over) rect(0, 574, 360, 66 + below + 1, c.floor);
    if (icon) {
      moved(() => canvas.clipRRect({ rect: { x: 169, y: 577, width: 22, height: 22 }, rx: 5, ry: 5 }, 1, true), () =>
        canvas.drawImageRectCubic(icon, { x: 0, y: 0, width: icon.width(), height: icon.height() }, { x: 169, y: 577, width: 22, height: 22 }, 1 / 3, 1 / 3, null));
    }
    say(LINES[0], 180, 612, 8.8, WHITE, 0.5);
    say(`${LINES[1]} ${LINES[2]}`, 180, 627.5, 8.6, over ? WHITE : c.l, 0.5);
  };

  const page = (which: number, t: number, picture: Cut | null, y: number) => {
    const one = told[which];
    moved(() => {
      canvas.translate(0, y);
      canvas.clipRect({ x: 0, y: 0, width: 360, height: paper.height }, 1, true);
    }, () => {
      rect(0, 0, 360, paper.height, TINT[one.slide].bg);
      canvas.translate(0, paper.top);
      moved(() => canvas.translate(0, -UP), () => {
        if (one.slide === 'open') slides.open(t, one);
        else if (one.slide === 'walk') slides.walk(t, one, picture);
        else if (one.slide === 'sleep') slides.sleep(t, one, picture);
        else if (one.slide === 'steps') slides.steps(t, one, picture);
        else if (one.slide === 'heart') slides.heart(t, one, picture);
        else if (one.slide === 'gym') slides.gym(t, one, picture);
        else if (one.slide === 'water') slides.water(t, one, picture);
        else slides.finish(t, one, picture);
      });
      signed(one.slide);
    });
  };

  const come = index > 0 && t < PUSH && !alone ? inOut(t / PUSH) : 1;
  if (come < 1) page(index - 1, secondsOf(told[index - 1].slide) + t, before, (-220 * paper.height * come) / 640);
  page(index, t, now, (1 - come) * paper.height);
}

/** How the design lies on a screen: as wide as it, and what is higher goes mostly above it. In points of the paper. */
export function paperOf(width: number, height: number, home: number): Paper & { scale: number } {
  const scale = Math.min(width / 360, height / 640);
  const high = height / scale;
  const more = Math.max(0, high - 640);
  const below = Math.min(more, home / scale, 28);
  return { scale, height: high, top: more - below, below };
}
