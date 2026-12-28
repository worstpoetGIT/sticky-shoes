/**
 * The three arcs for the corner of the lock screen, open at the bottom as in our app. Apple lets an app show nothing but a symbol there, no drawing of its own
 * and no pictures. So there is a symbol for every combination of the three rings, each in steps of a sixth, and the
 * widget chooses one. They are written before a build and are not kept in the repository.
 */
const fs = require('node:fs');
const path = require('node:path');

const STEPS = 6;
/** From the lower left over the top to the lower right, as in Rings.tsx. From the top, clockwise. */
const [FROM, FAR] = [Math.PI * 1.25, Math.PI * 1.5];
/** On paper of 100 points: how big, how thick the line of an arc and of its empty part, and from one arc to the next */
const [ACROSS, LINE, THIN, NEXT] = [96, 10.5, 2.4, 15];

const say = (value) => String(Math.round(value * 1000) / 1000);
const at = (radius, angle) => [radius * Math.sin(angle), -radius * Math.cos(angle)];

/** Along a circle around `middle`, as curves: symbols know no arcs. Angles from the top, clockwise. */
function along(middle, radius, from, to) {
  const parts = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 2)));
  const step = (to - from) / parts;
  const pull = (4 / 3) * Math.tan(step / 4) * radius;
  let out = '';
  for (let index = 0; index < parts; index++) {
    const [a, b] = [from + index * step, from + (index + 1) * step];
    const [[ax, ay], [bx, by]] = [at(radius, a), at(radius, b)];
    out += `C${[ax + pull * Math.cos(a), ay + pull * Math.sin(a), bx - pull * Math.cos(b), by - pull * Math.sin(b), bx, by].map((value, side) => say(value + middle[side % 2])).join(' ')}`;
  }
  return out;
}
const start = (middle, radius, angle) => `M${at(radius, angle).map((value, side) => say(value + middle[side])).join(' ')}`;

/** So much of an arc, with round ends */
function part(middle, radius, line, share) {
  const end = FROM + share * FAR;
  const cap = (angle, turn) => along(at(radius, angle).map((value, side) => value + middle[side]), line / 2, turn, turn + Math.PI);
  return `${start(middle, radius + line / 2, FROM)}${along(middle, radius + line / 2, FROM, end)}${cap(end, end)}${along(middle, radius - line / 2, end, FROM)}${cap(FROM, FROM + Math.PI)}Z`;
}

/** In the corner of the lock screen iOS may leave a symbol out that does not say how it wants to be drawn, see `properties` below. */
/** `steps`: of each ring, from the outside, how many sixths */
function drawing(steps, middle) {
  return steps.map((step, index) => {
    const radius = (ACROSS - LINE) / 2 - index * NEXT;
    return (step < STEPS ? part(middle, radius, THIN, 1) : '') + (step ? part(middle, radius, LINE, step / STEPS) : '');
  }).join('');
}

/** Three weights are asked for. They are the same, the rings do not get bolder. */
const WEIGHTS = { Ultralight: 265, Regular: 465, Black: 665 };
function symbol(steps) {
  const each = (draw) => Object.entries(WEIGHTS).map(([name, x]) => draw(name, x)).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" version="1.1" xmlns="http://www.w3.org/2000/svg">
<g id="Notes" font-family="sans-serif" font-size="13">
<rect x="0" y="0" width="800" height="600" fill="white"/>
<text id="template-version" fill="#505050" x="785" y="575" text-anchor="end">Template v.3.0</text>
</g>
<g id="Guides" stroke="rgb(39,170,225)" stroke-width="0.5">
<path id="Capline-S" d="M18,76 l800,0"/>
<path id="H-reference" stroke="none" d="M85,145.755 L87.685,145.755 L113.369,79.287 L114.052,79.287 L114.052,76 L112.148,76 L85,145.755 Z M95.693,121.536 L130.996,121.536 L130.263,119.313 L96.474,119.313 L95.693,121.536 Z M139.15,145.755 L141.787,145.755 L114.638,76 L113.466,76 L113.466,79.287 L139.15,145.755 Z"/>
<path id="Baseline-S" d="M18,146 l800,0"/>
${each((name, x) => `<path id="left-margin-${name}-S" d="M${x - 50},56 l0,110"/>\n<path id="right-margin-${name}-S" d="M${x + 50},56 l0,110"/>`)}
<path id="Capline-M" d="M18,276 l800,0"/>
<path id="Baseline-M" d="M18,346 l800,0"/>
<path id="Capline-L" d="M18,476 l800,0"/>
<path id="Baseline-L" d="M18,546 l800,0"/>
</g>
<g id="Symbols">
${each((name, x) => `<g id="${name}-S"><path d="${drawing(steps, [x, 111])}"/></g>`)}
</g>
</svg>
`;
}

const all = Array.from({ length: STEPS + 1 }, (_, step) => step);
/** As RingsControl in Control.swift calls them */
const names = () => all.flatMap((move) => all.flatMap((exercise) => all.map((stand) => [move, exercise, stand])));

function write(folder) {
  const catalog = path.join(folder, 'Rings.xcassets');
  const info = { author: 'xcode', version: 1 };
  fs.rmSync(catalog, { recursive: true, force: true });
  fs.mkdirSync(catalog, { recursive: true });
  fs.writeFileSync(path.join(catalog, 'Contents.json'), JSON.stringify({ info }));
  for (const steps of names()) {
    const name = `rings-${steps.join('')}`;
    fs.mkdirSync(path.join(catalog, `${name}.symbolset`));
    fs.writeFileSync(path.join(catalog, `${name}.symbolset`, `${name}.svg`), symbol(steps));
    fs.writeFileSync(path.join(catalog, `${name}.symbolset`, 'Contents.json'), JSON.stringify({ info, properties: { 'symbol-rendering-intent': 'hierarchical' }, symbols: [{ filename: `${name}.svg`, idiom: 'universal' }] }));
  }
}

module.exports = { STEPS, drawing, names, symbol, write };
