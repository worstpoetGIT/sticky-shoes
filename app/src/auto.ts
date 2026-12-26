// Syncing without a tap: when the app opens, when it closes, and about every 20 minutes in between
import { AppState } from 'react-native';
import { cancelWake, maySleep, onWake, refreshIn, stayAwake, wakeIn } from './core';
import { dayId, wearerOf } from './calc';
import { getData, hasWatch, onData, onWater, reload, todaysGoals } from './data';
import { note, noted } from './db';
import { log } from './log';
import './notices';
import { fillWeather } from './pastWeather';
import { readPhone } from './phone';
import { check, onDrink, take } from './widgets';
import { sync } from './server';
import { keepAgain } from './store';
import { isErrand, isFresh, isLinked, onWatch, pushWater, release, syncQuietly } from './watch';

/** iOS stops a closed app after about 30 seconds. Let go of the watch properly before that. */
const LONGEST = 25_000;
const RETRY = 1000;
const EVERY = 20 * 60;
/** Back after this long, the watch is always read, also when that happened in the background a moment ago */
const AWAY = 30 * 60_000;
/** Several taps in a row are one change for the server */
const TAPPING = 500;
/** With the app open, water has to arrive at once, so the connection is needed again soon */
const SOON = 100;
const LATER = 3000;
/**
 * Seconds after losing the watch from when iOS connects again, the moment the watch is in reach: that can be hours later.
 * At once the first time. Then longer every time the connection does not last, for a watch that does not want it.
 */
const BACK = 30;
let tries = 0;
const comeBack = () => (tries++ ? Math.min(EVERY, BACK * 2 ** (tries - 2)) : 1);

/** Tapping + and − again and again is one change for the watch */
const CHANGING = 3000;
/** What the watch has to know: the goals of today, and height, weight and age */
const forWatch = () => JSON.stringify([dayId(new Date()), todaysGoals(), wearerOf(getData().settings.profile, new Date().getFullYear())]);

const open = () => AppState.currentState === 'active';

/** `server`: the watch has just been heard */
type What = 'all' | 'water' | 'server';
let going: Promise<void> | null = null;
let signedIn = false;
/** Something came up during a sync that may have been past it already */
let again: { why: string; what: What; long?: boolean } | null = null;

/** One at a time: closing the app during a sync only makes sure that it can finish */
function auto(why: string, what: What = 'all', long = false) {
  void stayAwake().catch(() => {});
  going ??= everything(why, what, long)
    .catch((error) => log(`✗ ${error}`))
    .finally(() => {
      going = null;
      const next = again;
      again = null;
      if (next && signedIn) auto(next.why, next.what, next.long);
      else void maySleep().catch(() => {});
    });
}

async function everything(why: string, what: What, long: boolean) {
  reload(); // the day may have changed
  take();
  check();
  await readPhone('now');
  if (what === 'all' && !long && isFresh() && noted('for_watch') === forWatch()) what = 'water';
  // With a connection water has gone to the watch already, see pushWater
  const watch = hasWatch() && (what === 'all' || (what === 'water' && !isLinked()));
  log(`Syncing by itself: ${why}${watch ? '' : ', nothing to do on the watch'}`);
  const enough = setTimeout(() => !open() && !isErrand() && !isLinked() && release(), LONGEST);
  try {
    const part = what === 'all' ? 'all' : 'water';
    const telling = forWatch();
    let told = watch && (await syncQuietly(part));
    if (watch && !told && open()) {
      await new Promise((done) => setTimeout(done, RETRY));
      told = await syncQuietly(part);
    }
    if (told && part === 'all') note('for_watch', telling);
    await sync();
    if (open()) void fillWeather();
    // The widget has a few seconds to draw a new drink while iOS still lets the app run
    if (!open() && what === 'server') await new Promise((done) => setTimeout(done, 6000));
    check();
  } finally {
    clearTimeout(enough);
    const known = hasWatch() && noted('watch');
    if (!hasWatch() && signedIn) await refreshIn(EVERY);
    // From the last time everything was read: opening the app often must not put it off again and again
    const ago = isFresh() ? (Date.now() - Number(noted('synced_at'))) / 1000 : 0;
    if (known && signedIn) await wakeIn(known, isLinked() ? EVERY - ago : Math.min(EVERY - ago, comeBack()));
  }
}

/** See background.android.ts */
export const inBackground = (why: string) => (open() || going ? Promise.resolve() : everything(why, 'all', false));

/** While signed in. Returns how to stop. */
export function syncByItself() {
  signedIn = true;
  // Control Centre or a message only makes the app inactive: that is not closing it
  let away = AppState.currentState === 'background';
  let left = Date.now();
  void keepAgain()
    .catch((error) => log(`✗ Keychain: ${error}`))
    .then(() => auto(away ? 'woken by iOS' : 'opened'));
  const watching = AppState.addEventListener('change', (now) => {
    if (now === 'background') {
      away = true;
      left = Date.now();
      auto('closed');
    } else if (now === 'active' && away) {
      away = false;
      auto('opened', 'all', Date.now() - left >= AWAY);
    }
  });
  // The phone counts on while someone looks
  const counting = setInterval(() => open() && void readPhone(), 60_000);
  let tapping: ReturnType<typeof setTimeout> | undefined;
  const water = (why: string) => {
    pushWater();
    clearTimeout(tapping);
    tapping = setTimeout(() => {
      if (going) again = { why, what: 'water' };
      else auto(why, 'water');
    }, TAPPING);
  };
  let changing: ReturnType<typeof setTimeout> | undefined;
  let tried = noted('for_watch') ?? forWatch();
  const changes = onData(() => {
    if (!hasWatch() || !noted('watch') || forWatch() === tried) return;
    // A tap on a notification wakes the app only for a moment
    void stayAwake().catch(() => {});
    clearTimeout(changing);
    changing = setTimeout(() => {
      tried = forWatch();
      if (noted('for_watch') === tried) return going ? undefined : void maySleep().catch(() => {});
      const why = 'new goals or a new weight for the watch';
      if (going) again = { why, what: 'all', long: true };
      else auto(why, 'all', true);
    }, CHANGING);
  });
  const drinks = onDrink(() => water('water from the widget'));
  onWater(() => water('water in the app'));
  // Also when the watch comes back into reach, and then it may have been read a moment ago
  const alarm = onWake((why) => {
    if (why.startsWith('failed')) return log(`✗ Wake-up ${why}`);
    if (isFresh() && isLinked() && !going) {
      // Too early. Asking again now could go round and round.
      log(`Woken early, ${why}`);
      return void maySleep().catch(() => {});
    }
    auto(`${isFresh() ? 'the watch is back' : 'time for a sync'}, ${why}`);
  });
  let back: ReturnType<typeof setTimeout> | undefined;
  onWatch((what) => {
    const known = noted('watch');
    if (what === 'gone') tries = 0;
    if (open() && (what === 'gone' || what === 'dropped')) {
      clearTimeout(back);
      back = setTimeout(() => open() && !going && auto('the watch was lost', 'water'), what === 'gone' ? SOON : LATER);
      return;
    }
    if (what === 'gone' || what === 'dropped') return void (known && wakeIn(known, comeBack()).catch(() => {}));
    if (what === 'awake') return auto('time for a sync, the watch said something');
    if (going) again = { why: 'water from the watch', what: 'server' };
    else auto('water from the watch', 'server');
  });
  return () => {
    signedIn = false;
    clearInterval(counting);
    watching.remove();
    alarm.remove();
    drinks();
    changes();
    clearTimeout(changing);
    clearTimeout(tapping);
    clearTimeout(back);
    onWater(() => {});
    onWatch(() => {});
    release();
    void cancelWake().catch(() => {});
  };
}
