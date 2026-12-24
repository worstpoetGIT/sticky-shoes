// The conversation with our water app on the watch, without the Bluetooth, so that it can be tested.
//
// The phone never opens the app on the watch (a ping would do that, over whatever is on the screen), and only sends to it
// when it has just spoken. While open, the app speaks at every tap and several times a second, and that is how both stay the same.
//
// watch: log (drinks the phone does not have, or that were taken back, and a summary of what it shows)
// phone: got            only when there were drinks. watch: log again, if there are more
// phone: today (the whole list of today, in parts), which replaces the one on the watch. Also at once after a change here.

/** [id, ml, time in seconds, 1 when taken back] */
export type Drink = [string, number, number, 0 | 1];
type Told = { t: 'log'; e: Drink[]; left: number; shows: string; opened: boolean };

const PER_MESSAGE = 15; // a message must stay under 1000 bytes
const PATIENCE = 5000;

/** What the watch answers to a message */
const NOT_INSTALLED = 200;
const RECEIVED = 207;

export type Water = { day: string; goal: number; bottle: number; drinks: { id: string; ml: number; time: number }[] };

type Needs = {
  tell: (message: string) => void;
  save: (drinks: Drink[]) => void;
  /** Today's drinks, once everything from the watch is in */
  today: () => Water;
  /** `problem` is empty when all went well. `closed`: the app is not open any more. */
  done: (problem: string, closed?: boolean) => void;
};

export function read(text: string): Told | null {
  try {
    const told = JSON.parse(text);
    if (told?.t !== 'log' || !Array.isArray(told.e)) return null;
    const good = (drink: unknown) =>
      Array.isArray(drink) && typeof drink[0] === 'string' && drink[0].length > 0 && drink[0].length <= 40 &&
      drink[1] > 0 && drink[1] <= 99_999 && drink[2] > 1_700_000_000 && drink[2] < 4_000_000_000;
    return { t: 'log', e: told.e.filter(good), left: Number(told.left) || 0, shows: String(told.h), opened: told.o === 1 };
  } catch {
    return null;
  }
}

/** The app on the watch is only saying that it is open, and shows the same as the phone. The other side is drinks.js. */
export function isSame({ e, left, shows, opened }: Told, { drinks, goal, bottle }: Water) {
  const total = drinks.reduce((sum, drink) => sum + drink.ml, 0);
  // Just opened it shows nothing before it has heard from here
  return !opened && !e.length && !left && shows === [total, drinks.length, goal, bottle].join('/');
}

export function talk({ tell, save, today, done }: Needs) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  /** Waiting for the watch to confirm this one */
  let sending: 'got' | 'today' | null = null;
  const waiting: { name: 'got' | 'today'; text: string }[] = [];

  const end = (problem: string, closed = false) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    done(problem, closed);
  };
  const later = (what: () => void, wait: number) => {
    clearTimeout(timer);
    timer = setTimeout(what, wait);
  };
  /** It received something, so it is open */
  let reached = false;
  const list = () => {
    const { day, goal, bottle, drinks } = today();
    const parts = Math.max(1, Math.ceil(drinks.length / PER_MESSAGE));
    for (let part = 0; part < parts; part++) {
      const e = drinks
        .slice(part * PER_MESSAGE, (part + 1) * PER_MESSAGE)
        .map(({ id, ml, time }) => [id, ml, Math.floor(time / 1000)]);
      waiting.push({ name: 'today', text: JSON.stringify({ t: 'today', d: day, g: goal, s: bottle, p: part, n: parts, e }) });
    }
  };
  const next = () => {
    const message = waiting.shift();
    if (!message) return;
    sending = message.name;
    tell(message.text);
  };

  return {
    start() {
      list();
      next();
    },
    stop() {
      over = true;
      clearTimeout(timer);
    },
    answered(code: number | null) {
      if (over) return;
      const what = sending;
      sending = null;
      if (code === NOT_INSTALLED) return end('Sticky Shoes is not on your watch, so water stays on the phone.');
      if (code !== RECEIVED && !reached) return end('', true);
      if (code !== RECEIVED) return end('The water app on your watch stopped answering. Your drinks are safe, sync again.');
      reached = true;
      if (waiting.length) return next();
      if (what === 'today') return end('');
      later(() => end('The water app on your watch stopped answering. Your drinks are safe, sync again.'), PATIENCE);
    },
    heard(text: string) {
      const told = read(text);
      if (!told || over) return;
      clearTimeout(timer);
      save(told.e);
      reached = true;
      if (told.e.length) waiting.push({ name: 'got', text: JSON.stringify({ t: 'got', k: told.e.map((drink) => [drink[0], drink[3] ? 1 : 0]) }) });
      if (!told.left) list();
      if (!sending) next();
    },
  };
}
