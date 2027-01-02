// From words to food: "a third of a potato, boiled, with 150 g of tofu". All of it on the phone.
import { allFoods, inside, type Dish, type Eaten } from './foods.ts';

/** One food of what was typed */
export type Part = {
  /** As it was typed */
  text: string;
  /** Null: nothing in the table is called like that */
  dish: Dish | null;
  grams: number;
  /** The grams were not said, they are what one of it or a portion weighs */
  about: boolean;
  /** Said so exactly that nobody has to be asked: this very food, weighed or counted */
  sure: boolean;
  /** Words that are not in the name of the dish: it may be something else */
  missed: string[];
  /** What else could have been meant */
  others: Dish[];
};

// MARK: How much

const NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, couple: 2, few: 3,
  half: 1 / 2, quarter: 1 / 4, third: 1 / 3, quarters: 1 / 4, thirds: 1 / 3,
};
const WEIGHTS: Record<string, number> = {
  g: 1, gm: 1, gms: 1, gr: 1, gram: 1, grams: 1, gramme: 1, grammes: 1, kg: 1000, kgs: 1000, kilo: 1000, kilos: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6,
  ml: 1, mls: 1, millilitre: 1, millilitres: 1, cl: 10, l: 1000, litre: 1000, litres: 1000, liter: 1000,
};
/** What a millilitre of it weighs, in grams. Drinks and wet food are as heavy as water, but a bowl of granola is mostly air. */
const LIGHT: [RegExp, number][] = [
  [/granola|muesli/i, 0.45], [/\boats\b(?!.*(milk|drink))|oatmeal/i, 0.4], [/flakes|cereal|puffed|crisps|popcorn|krispies/i, 0.15], [/flour|cocoa/i, 0.55],
  [/\bnuts?\b|almonds?\b|cashew|peanuts|raisins|seeds/i, 0.6], [/spinach|salad|lettuce|leaves/i, 0.15], [/\brice\b|quinoa|couscous|pasta/i, 0.75],
];
const VOLUME = /\d\s*(ml|mls|cl|l|lit(re|er)s?|millilit(re|er)s?)\b/i;
/** In grams, when the food itself does not say it */
const UNITS: Record<string, number> = {
  slice: 35, bowl: 200, plate: 300, cup: 160, mug: 250, glass: 250, handful: 30, tablespoon: 15, teaspoon: 5, spoon: 15, scoop: 30, tin: 240, can: 330, bottle: 500, pint: 568, bar: 45, packet: 40,
  piece: 0, portion: 0, serving: 0, fillet: 0, rasher: 25, ball: 120, tub: 300, row: 25, palm: 120, fist: 150, bag: 25,
};
const SAME: Record<string, string> = { tbsp: 'tablespoon', tbs: 'tablespoon', tbsps: 'tablespoon', tsp: 'teaspoon', tsps: 'teaspoon', pcs: 'piece', pc: 'piece', pack: 'packet', katori: 'bowl', scoops: 'scoop', slices: 'slice', loaves: 'loaf', glasses: 'glass' };
const SIZES: Record<string, number> = { small: 0.75, little: 0.75, medium: 1, regular: 1, normal: 1, big: 1.3, large: 1.3 };

const unitOf = (word: string) => {
  const one = SAME[word] ?? (word in UNITS ? word : word.replace(/s$/, ''));
  return one in UNITS ? one : undefined;
};
const numberOf = (word: string) => (/^\d+(\.\d+)?$/.test(word) ? Number(word) : /^\d+\/\d+$/.test(word) ? Number(word.split('/')[0]) / Number(word.split('/')[1]) : NUMBERS[word]);

/** What one of `unit` weighs. "two tablespoons" of the food being 50 g, a tablespoon is 25. */
function weightOf(dish: Dish, unit: string | undefined) {
  if (!unit) return dish.each ?? dish.grams;
  const words = dish.portion.split(/[ ,]+/);
  const at = words.findIndex((word) => unitOf(word) === unit);
  if (at >= 0) return dish.grams / words.slice(0, at).reduce((all, word) => all * (numberOf(word) ?? 1), 1);
  const drink = /glass|cup|can/.test(dish.portion);
  return (unit === 'cup' && drink ? 240 : UNITS[unit]) || (unit === 'piece' || unit === 'fillet' ? dish.each : undefined) || dish.grams;
}

// MARK: Which food

/** Say nothing about the food */
const FILL = new Set('i ive had have has ate eaten eat drank drink just got made for lunch dinner breakfast supper snack brunch was is were it its my me this that today yesterday morning afternoon evening night of the some bit more about around approximately approx roughly nearly almost or so also then x to at from'.split(' '));
/** Good to know, but the food is the same without them */
const WEAK = new Set('fresh homemade home plain simple hot cold warm chopped sliced diced cubed shredded grated organic leftover nice whole full mixed style indian irish peeled lean natural extra tasty healthy piece small large medium only'.split(' '));
/** How it was made. Words of one kind are the same. */
const WAYS: Record<string, string> = {
  boiled: 'boiled', boil: 'boiled', steamed: 'boiled', cooked: 'cooked', baked: 'baked', roasted: 'roasted', roast: 'roasted', airfried: 'baked', grilled: 'grilled', grill: 'grilled', barbecued: 'grilled', bbq: 'grilled',
  fried: 'fried', stirfried: 'fried', raw: 'raw', dry: 'raw', dried: 'raw', uncooked: 'raw', toasted: 'toasted', mashed: 'mashed', scrambled: 'scrambled', poached: 'poached',
};
const COOKED = new Set(['boiled', 'baked', 'roasted', 'grilled', 'fried', 'mashed', 'scrambled', 'poached', 'toasted']);
const alike = (a: string, b: string) => a === b || a === 'cooked' || b === 'cooked' || (/^(baked|roasted)$/.test(a) && /^(baked|roasted)$/.test(b));
const EMPTY = new Set(['and', 'with', 'in', 'on', 'without', 'made', 'by', 'as', 'type', 'not']);
/** Contain nothing worth counting */
const NOTHING = /^(tap |still |sparkling )?(water|ice|salt|spices?|masala|black pepper|pepper powder|chilli powder|turmeric|cumin|lemon|lime|herbs|vinegar)$/;

const stem = (word: string) => (word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 4 && /(oes|ches|shes|sses)$/.test(word) ? word.slice(0, -2) : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
const wordsOf = (text: string) => text.toLowerCase().replace(/['’]/g, '').replace(/air[- ]fried/g, 'airfried').replace(/stir[- ]fried/g, 'stirfried').split(/[^a-z0-9%à-ÿ]+/).filter((word) => word && !EMPTY.has(word)).map((word) => WAYS[word] ?? stem(word));

type Name = { words: Set<string>; first: Set<string> };
type Entry = { dish: Dish; names: Name[] };
let index: { entries: Entry[]; often: Map<string, number>; joined: RegExp[] } | undefined;
function read() {
  if (index) return index;
  const often = new Map<string, number>();
  const entries = allFoods().map((dish) => {
    const names = [dish.name, ...dish.words].map((name) => ({ words: new Set(wordsOf(name)), first: new Set(wordsOf(dish.daily ? name : name.split(',').slice(0, 2).join(' '))) }));
    for (const word of new Set(names.flatMap(({ words }) => [...words]))) often.set(word, (often.get(word) ?? 0) + 1);
    return { dish, names };
  });
  // "tea with milk" is one thing, not two, and so is "sausage, pork"
  const joined = entries.filter(({ dish }) => dish.daily).flatMap(({ dish }) => [dish.name, ...dish.words]).map((name) => name.toLowerCase())
    .filter((name) => / (with|and|in|on|of) /.test(name) || (name.includes(',') && !wordsOf(name.split(',')[1]).every((word) => word === 'raw' || word === 'cooked' || COOKED.has(word))))
    .sort((a, b) => b.length - a.length)
    .map((name) => new RegExp(`\\b${name.replace(/[^a-z0-9% ,]/g, '.').replace(/,? /g, ',? ')}(?![a-z0-9%])`, 'g'));
  return (index = { entries, often, joined });
}

/** One letter wrong, missing, too many, or two swapped */
function near(a: string, b: string) {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b;
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  const [x, y] = [a.slice(at), b.slice(at)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** The best ones first. `typing`: the last word may not be finished. */
function search(typed: string[], typing: boolean) {
  const { entries, often } = read();
  const known = typed.map((word, at) => {
    if (typing && at === typed.length - 1 && word.length > 2) {
      const begun = [...often.keys()].filter((other) => other.startsWith(word));
      if (begun.length) return begun;
    }
    return often.has(word) || word.length < 5 ? [word] : [...often.keys()].filter((other) => near(word, other));
  });
  const isWay = (word: string) => word === 'cooked' || word === 'raw' || COOKED.has(word);
  const worth = (word: string) => (WEAK.has(word) ? 0.05 : isWay(word) ? 0.3 : 1);
  const all = typed.reduce((sum, word) => sum + worth(word), 0);
  if (!typed.some((word) => worth(word) === 1)) return [];
  const way = typed.find(isWay);
  const last = typed.findLastIndex((word) => worth(word) === 1);
  const found = entries.flatMap(({ dish, names }) => {
    let best = 0;
    let missed: string[] = [];
    for (const { words, first } of names) {
      let got = 0;
      let main = false;
      const without: string[] = [];
      typed.forEach((word, at) => {
        const hit = words.has(word) ? word : known[at].find((other) => words.has(other));
        const same = hit !== undefined || (isWay(word) && word !== 'raw' && [...words].some((other) => COOKED.has(other) && alike(word, other))) || (COOKED.has(word) && words.has('cooked'));
        if (!same) {
          if (worth(word) === 1) without.push(word);
          return;
        }
        // A word that is only begun, or written wrong, is a little less sure
        got += worth(word) * (hit !== undefined && hit !== word ? 0.97 : 1);
        // Of a "ham sandwich" the sandwich is what counts
        if (at === last && hit !== undefined && first.has(hit)) main = true;
      });
      if (!main) continue;
      // Of its own name what was not said counts against it, the main words most
      let own = 0;
      let said = 0;
      for (const word of words) {
        const weight = isWay(word) || WEAK.has(word) ? 0.25 : first.has(word) ? 1 : 0.4;
        own += weight;
        if (typed.some((one, at) => known[at].includes(word) || one === word)) said += weight;
      }
      const against = way && [...words].some((word) => isWay(word) && !alike(word, way)) && !words.has(way) ? 0.12 : 0;
      const raw = !way && words.has('raw') ? 0.08 : 0;
      const score = 0.62 * (got / all) + 0.38 * (said / own) - against - raw;
      if (score > best) [best, missed] = [score, without];
    }
    return best > 0 ? [{ dish, score: best + (dish.daily ? 0.12 : 0), missed }] : [];
  });
  return found.sort((a, b) => b.score - a.score || a.dish.name.length - b.dish.name.length);
}
/** Below this it is something else */
/** With every letter all of a long text is read again, but only the words of now are new */
const known = new Map<string, ReturnType<typeof search>>();
function find(typed: string[], typing: boolean) {
  const key = `${typing} ${typed.join(' ')}`;
  let found = known.get(key);
  if (!found) {
    if (known.size > 3000) known.clear();
    known.set(key, (found = search(typed, typing)));
  }
  return found;
}

const ENOUGH = 0.56;

// MARK: The sentence

/** Where it is from is not a food */
const OUT = /\b(from|at|in) (a |an |the |my |our )?(local |indian |chinese |italian )?(take-?away|restaurant|canteen|caf[eé]|shop|deli)(?![\w-])/g;
type Piece = { /** Its amount stood behind it, so that nothing more belongs to it */ closed?: boolean; text: string[]; times: number | null; unit?: string; weight: number | null; size: number; words: string[] };
const fresh = (): Piece => ({ text: [], times: null, weight: null, size: 1, words: [] });

function pieces(typed: string): Piece[] {
  const { joined } = read();
  let text = ` ${typed.toLowerCase()} `
    .replace(OUT, ' ')
    .replace(/[¼½¾⅓⅔⅛]/g, (sign) => ` ${{ '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' }[sign]} `)
    .replace(/(\d)\s*\/\s*(\d+)(st|nd|rd|ths|th|s)?\b/g, '$1/$2')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\b(salt and pepper|salt & pepper)\b/g, ' ')
    .replace(/\b(\d+|one|two|three|four|five)\s+and\s+(?:a |an |one )?(half|quarter|\d\/\d)\b/g, (_, whole, part) => ` ${numberOf(whole)! + numberOf(part)!} `)
    .replace(/\b(\d+) (\d+\/\d+)\b/g, (_, whole, part) => ` ${Number(whole) + numberOf(part)!} `)
    .replace(/\b(omelett?e?) (?:with|of|from|made with|made of) (\w+) eggs?\b/g, '$2 egg $1')
    .replace(/\b(half|quarter|third) (?:of )?(a |an )?dozen\b/g, (_, part) => ` ${12 * numberOf(part)!} `)
    .replace(/(\d)\s*(x|×)\s*(?=\d)/g, '$1 ')
    .replace(/(\d)([a-z]+)\b/g, (all, digit, word) => (word in WEIGHTS || unitOf(word) || word === 'x' ? `${digit} ${word}` : all));
  for (const name of joined) text = text.replace(name, (found) => found.replace(/,? /g, '_'));
  const out: Piece[] = [];
  for (const section of text.split(/[;\n+&]|,|\.(?!\d)|\b(?:and|with|plus|along|served|topped|on|alongside|followed by|without)\b/)) {
    let now = fresh();
    const words = section.replace(/[()[\]"“”!?:]/g, ' ').split(/\s+/).filter(Boolean);
    words.forEach((word, at) => {
      const number = numberOf(word);
      const next = words[at + 1];
      if (number !== undefined) {
        // "rice 200 g", "rice 2 bowls"
        const weighs = next !== undefined && (next in WEIGHTS || (unitOf(next) !== undefined && (words[at + 2] === undefined || numberOf(words[at + 2]) !== undefined)));
        // "rice 200 g" belongs together, "rice 2 rotis" does not
        if (now.words.length && (now.times !== null || !weighs)) {
          if (!(word === 'a' || word === 'an') || now.times !== null || !next) {
            out.push(now);
            now = fresh();
          }
        }
        now.closed = now.words.length > 0;
        now.times = (now.times ?? 1) * number;
      } else if (word in WEIGHTS && now.times !== null && now.weight === null) {
        now.weight = now.times * WEIGHTS[word];
      } else if (!now.words.length && word in SIZES && next) {
        now.size = SIZES[word];
      } else if (!now.unit && unitOf(word) && (now.words.length ? now.closed : next)) {
        now.unit = unitOf(word);
      } else if (!FILL.has(word)) {
        if (now.closed) {
          out.push(now);
          now = fresh();
        }
        now.words.push(word.replace(/_/g, ' '));
      } else return;
      now.text.push(word.replace(/_/g, ' '));
    });
    out.push(now);
  }
  return out;
}

/** The comma of "potato, boiled" is not the end of a food */
function joinWays(all: Piece[]) {
  const out: Piece[] = [];
  for (const piece of all) {
    const last = out[out.length - 1];
    const only = piece.words.length > 0 && wordsOf(piece.words.join(' ')).every((word) => word === 'cooked' || word === 'raw' || COOKED.has(word) || WEAK.has(word));
    if (last?.words.length && only && (piece.times === null || last.times === null)) {
      last.words.push(...piece.words);
      last.text.push(...piece.text);
      last.times ??= piece.times;
      last.weight ??= piece.weight;
      last.unit ??= piece.unit;
    } else if (last?.words.length && !piece.words.length && piece.times !== null && last.times === null) {
      Object.assign(last, { times: piece.times, weight: piece.weight, text: [...last.text, ...piece.text] });
    } else if (piece.words.length) out.push(piece);
  }
  return out;
}

const MOST_WORDS = 14;
/** "dal rice" is dal and rice, when both are known on their own */
function twoOf(words: string[], open: boolean) {
  for (let at = words.length - 1; at > 0; at--) {
    const both = [find(wordsOf(words.slice(0, at).join(' ')), false), find(wordsOf(words.slice(at).join(' ')), open)];
    // "chicken curry gravy" is not two bowls of it
    if (both.every(([best]) => best?.dish.daily && !best.missed.length && best.score > 0.9) && both[0][0].dish !== both[1][0].dish) return both;
  }
  return null;
}

const GRAVY = 'Curry gravy, without meat';
/** What a dish is without its meat, when somebody says how much of that was in it */
const MEATS: [dish: RegExp, meat: RegExp, rest: string][] = [
  [/^Chicken (curry|korma)$|^Butter chicken$/, /^(roast )?chicken/i, GRAVY], [/^Lamb curry$/, /^(lamb|mutton|goat)/i, GRAVY], [/^Fish curry$/, /^(white fish|fish|cod|salmon|tuna|prawn)/i, GRAVY],
  [/^Egg curry$/, /^egg/i, GRAVY], [/^Paneer butter masala$/, /^paneer/i, GRAVY], [/^Chicken biryani$/, /^(roast )?chicken/i, 'Rice, cooked'],
];
/** One piece of meat as it is cut for a curry. A whole fillet is no piece. */
const A_PIECE = 45;
/** "chicken curry with 30 g of chicken": that chicken is the one in the curry, so the rest of it is gravy. Or it would count twice. */
function withoutMeat(typed: string, parts: Part[]): Part[] {
  if (!/\b(curry|gravy|masala|korma|biryani|butter chicken)\b[^,;.\n]*\bwith\b/i.test(typed)) return parts;
  const out = [...parts];
  parts.forEach((part, at) => {
    const next = parts[at + 1];
    const [, meat, rest] = MEATS.find(([dish]) => part.dish && dish.test(part.dish.name)) ?? (part.dish?.name === GRAVY ? [null, /^(roast )?chicken|^(lamb|mutton|goat|white fish|fish|prawn|paneer)/i, GRAVY] : []);
    if (!meat || !rest || !next?.dish || !meat.test(next.dish.name)) return;
    const pieces = /^(\S+)\b.*\bpieces?\b/.exec(next.text);
    const count = pieces && numberOf(pieces[1]);
    const egg = /^egg/i.test(next.dish.name) && /^(\d|a\b|one|two|three|four|five|six)/.test(next.text);
    if (next.about && !count && !egg) return;
    const grams = count && !egg ? Math.round(count * A_PIECE) : next.grams;
    const other = allFoods().find(({ name }) => name === rest)!;
    // A weighed curry was weighed with its meat
    if (part.dish!.name !== rest) out[at] = { ...part, dish: other, grams: part.about && rest === GRAVY ? Math.min(other.grams, part.grams) : Math.max(1, part.grams - grams), sure: false, missed: [], others: [part.dish!, ...part.others] };
    out[at + 1] = { ...next, grams };
  });
  return out;
}

const MEAT = String.raw`(?:chicken|lamb|mutton|goat|fish|prawns?|eggs?|paneer)`;
const CUT = String.raw`(?: (?:thighs?|breasts?|legs?|drumsticks?|wings?|pieces?|meat|fillets?|boneless|cooked|boiled)){0,4}`;
const MUCH = String.raw`(?:\d+(?:\.\d+)?\s*(?:g|gms?|grams?)\b|(?:\d+|a|one|two|three|four|five|six)(?:\s+(?:small|big|medium))?(?:\s+pieces?\b|(?=\s+eggs?\b)))`;
const DISH = String.raw`\b(curry|gravy|masala|korma|biryani|butter chicken)\b`;
/** Between the dish and what is in it: words that say it is in there, and words that say nothing */
const SAYS = /\b(which|that|has|had|have|having|contains?|contained|containing|includes?|included|including|inside|made|where|in|with|only|just|of)\b|\(/i;
const GAP = String.raw`[ ,.:(]{1,3}`;
// Every part of it ends after a few words: without that a long text could keep the phone busy for minutes
const LINK = String.raw`(?:${GAP}(?:which|that|has|had|have|having|contains?|contained|containing|includes?|included|including|inside|made|where|in|with|only|just|of|and|but|it|there|is|was|were|are|about|around|approximately|roughly|like|the|from|using|total|a)\b){0,8}`;
const SAID: [RegExp, string | ((all: string, ...parts: string[]) => string)][] = [
  // "chicken thighs curry"
  [new RegExp(String.raw`\b(${MEAT}) (?:thighs?|breasts?|legs?|drumsticks?|pieces?) (?=curry|gravy|masala|korma|biryani)`, 'gi'), '$1 '],
  // "chicken curry, 30 g of chicken thighs in it"
  [new RegExp(String.raw`${DISH}${GAP}(?:and )?(${MUCH}) ?(?:of )?(${MEAT}${CUT}) (?:in it|inside|in there|in that)\b`, 'gi'), '$1 with $2 of $3'],
  // "chicken curry which has only 30 g of chicken thighs"
  [new RegExp(String.raw`${DISH}(${LINK}${GAP})(${MUCH}) ?(?:of )?(?:the )?(?=${MEAT}\b)`, 'gi'), (all, dish, link, much) => (SAYS.test(link) ? `${dish} with ${much} of ` : all)],
  // "chicken curry where the chicken is 30 g"
  [new RegExp(String.raw`${DISH}(${LINK}${GAP})(${MEAT}${CUT})(?: (?:is|was|were|are|only|about|just)){1,3} (${MUCH})`, 'gi'), (all, dish, link, meat, much) => (SAYS.test(link) ? `${dish} with ${much} of ${meat}` : all)],
  // "chicken curry 30 g chicken thighs", but not "mutton curry 200 g chicken 100 g"
  [new RegExp(String.raw`${DISH} (${MUCH}) (?:of )?(?=${MEAT}\b[^\d,;]{0,60}(?:$|[,;.\n]))`, 'gi'), '$1 with $2 of '],
  // "30 g of chicken thighs in curry"
  [new RegExp(String.raw`(${MUCH}) ?(?:of )?(${MEAT})(${CUT}) (?:in|inside|from|with) (?:(?:a|an|the|my|some|bowl|plate|of) ){0,4}(?:${MEAT} )?(curry|gravy|masala|korma|biryani)\b`, 'gi'), '$2 $4 with $1 of $2$3'],
];

/** Everything that was eaten. `typing`: the last word may not be finished yet. */
export function partsOf(typed: string, typing = false): Part[] {
  const plain = SAID.reduce((text, [said, so]) => text.replace(said, so as string), typed.replace(/[^\S\n]+/g, ' '));
  return withoutMeat(plain, readParts(plain, typing));
}
function readParts(typed: string, typing: boolean): Part[] {
  const all = joinWays(pieces(typed)).filter(({ words }) => !NOTHING.test(words.join(' ')));
  const open = typing && /[a-zà-ÿ]$/i.test(typed);
  return all.flatMap(({ text, words: said, times, unit, weight, size }, at) => {
    // No food has a longer name, and a sentence without an end would take minutes
    const words = said.slice(0, MOST_WORDS);
    const last = open && at === all.length - 1;
    const found = find(wordsOf(words.join(' ')), last);
    const best = found[0]?.score >= ENOUGH ? found[0] : undefined;
    const two = !best || best.missed.length ? twoOf(words, last) : null;
    const counted = times !== null && (!unit || unit === 'piece') && size === 1;
    return (two ?? [found]).map((found, _, { length }): Part => {
      const good = two || best;
      const dish = good ? found[0].dish : null;
      // 200 of something as big as an egg are grams
      const grams = weight ?? (dish && times !== null && times >= 20 && !unit && !(dish.each && dish.each <= 20) ? times : null);
      const light = dish && weight !== null && VOLUME.test(text.join(' ')) ? LIGHT.find(([name]) => name.test(dish.name))?.[1] : undefined;
      const guess = dish ? (times === null && !unit ? dish.grams : (times ?? 1) * weightOf(dish, unit)) * size : 100;
      return {
        text: text.join(' '),
        dish,
        grams: Math.max(1, Math.round(((grams ?? guess) * (light ?? 1)) / (times === null && !unit ? 1 : length))),
        about: grams === null || length > 1 || !!light,
        sure: !light && !two && !!best && best.score > 0.9 && !best.missed.length && !best.dish.estimate && (grams !== null || (counted && !!best.dish.each)),
        missed: dish ? found[0].missed : [],
        others: found.filter((one) => one.dish !== dish && one.score > 0.4).slice(0, 6).map((one) => one.dish),
      };
    });
  });
}

/** All of it together, in whole numbers */
export function mealOf(parts: Part[]): Omit<Eaten, 'name'> {
  const sum = { calories: 0, protein: 0, fat: 0, carbs: 0 };
  /** Only when it is known of something in it */
  let fibre: number | undefined;
  for (const { dish, grams } of parts) {
    if (!dish) continue;
    const one = inside(dish, grams);
    for (const name of ['calories', 'protein', 'fat', 'carbs'] as const) sum[name] += one[name];
    if (one.fibre !== undefined) fibre = (fibre ?? 0) + one.fibre;
  }
  return { calories: Math.round(sum.calories), protein: Math.round(sum.protein), fat: Math.round(sum.fat), carbs: Math.round(sum.carbs), ...(fibre !== undefined && { fibre: Math.round(fibre) }) };
}

/** In words that are read again as the same food */
export const inWords = (parts: Part[]) => {
  const text = parts.map(({ dish, grams, text }) => (dish ? `${grams} g ${dish.name.toLowerCase().replace(/,/g, '')}` : text)).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** The phone knows this as well as anyone: no question has to be paid for it */
export const needsNobody = (typed: string, parts: Part[]) => parts.length > 0 && parts.every(({ sure }) => sure) && typed.search(OUT) < 0;
