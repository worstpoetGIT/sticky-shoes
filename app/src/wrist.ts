// The conversation with our water app on the watch, without the Bluetooth, so that it can be tested.
//
// phone: hello          watch: log (drinks the phone does not have, or that were taken back)
// phone: got            watch: log again, if there are more
// phone: today (the whole list of today, in parts), which replaces the one on the watch

/** [id, ml, time in seconds, 1 when taken back] */
export type Drink = [string, number, number, 0 | 1];
type Told = { t: 'log'; e: Drink[]; left: number };

const PER_MESSAGE = 15; // a message must stay under 1000 bytes
const TRIES = 4;
const OPENING = 1800;
const PATIENCE = 5000;

/** What the watch answers to a ping or a message */
const NOT_INSTALLED = 200;
const RECEIVED = 207;

type Needs = {
  ping: () => void;
  tell: (message: string) => void;
  save: (drinks: Drink[]) => void;
  /** Today's drinks, once everything from the watch is in */
  today: () => { day: string; goal: number; bottle: number; drinks: { id: string; ml: number; time: number }[] };
  /** `problem` is empty when all went well */
  done: (problem: string) => void;
};

export function read(text: string): Told | null {
  try {
    const told = JSON.parse(text);
    if (told?.t !== 'log' || !Array.isArray(told.e)) return null;
    const good = (drink: unknown) =>
      Array.isArray(drink) && typeof drink[0] === 'string' && drink[0].length > 0 && drink[0].length <= 40 &&
      drink[1] > 0 && drink[1] <= 5000 && drink[2] > 1_700_000_000 && drink[2] < 4_000_000_000;
    return { t: 'log', e: told.e.filter(good), left: Number(told.left) || 0 };
  } catch {
    return null;
  }
}

export function talk({ ping, tell, save, today, done }: Needs) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let tries = 0;
  let over = false;
  /** Waiting for the watch to confirm this one */
  let sending: 'ping' | 'hello' | 'got' | 'today' | null = null;
  const waiting: { name: 'got' | 'today'; text: string }[] = [];

  const end = (problem: string) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    done(problem);
  };
  const later = (what: () => void, wait: number) => {
    clearTimeout(timer);
    timer = setTimeout(what, wait);
  };
  const hello = () => {
    if (sending) return;
    if (++tries > TRIES) return end('Open Sticky Shoes on the watch, then sync again to bring your water together.');
    sending = 'hello';
    tell(JSON.stringify({ t: 'hello' }));
  };
  const next = () => {
    const message = waiting.shift();
    if (!message) return;
    sending = message.name;
    tell(message.text);
  };

  return {
    start() {
      sending = 'ping';
      ping();
    },
    stop() {
      over = true;
      clearTimeout(timer);
    },
    answered(code: number | null) {
      if (over) return;
      const what = sending;
      sending = null;
      if (what === 'ping') {
        if (code === NOT_INSTALLED) return end('Sticky Shoes is not on your watch, so water stays on the phone.');
        if (waiting.length) return next(); // it spoke first
        return later(hello, OPENING);
      }
      if (what === 'hello') {
        if (waiting.length) return next();
        if (code !== RECEIVED) return later(hello, OPENING);
        return later(() => end('The water app on your watch is an old version. Install the new one.'), PATIENCE);
      }
      if (code !== RECEIVED) return end('The water app on your watch stopped answering. Your drinks are safe, sync again.');
      if (waiting.length) return next();
      if (what === 'today') return end('');
      later(() => end('The water app on your watch stopped answering. Your drinks are safe, sync again.'), PATIENCE);
    },
    heard(text: string) {
      const told = read(text);
      if (!told || over) return;
      clearTimeout(timer);
      save(told.e);
      waiting.push({ name: 'got', text: JSON.stringify({ t: 'got', k: told.e.map((drink) => [drink[0], drink[3] ? 1 : 0]) }) });
      if (!told.left) {
        const { day, goal, bottle, drinks } = today();
        const parts = Math.max(1, Math.ceil(drinks.length / PER_MESSAGE));
        for (let part = 0; part < parts; part++) {
          const e = drinks
            .slice(part * PER_MESSAGE, (part + 1) * PER_MESSAGE)
            .map(({ id, ml, time }) => [id, ml, Math.floor(time / 1000)]);
          waiting.push({ name: 'today', text: JSON.stringify({ t: 'today', d: day, g: goal, s: bottle, p: part, n: parts, e }) });
        }
      }
      if (!sending) next();
    },
  };
}
