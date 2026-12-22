// Syncing without a tap: when the app opens, when it closes, and about every 45 minutes in between
import { AppState } from 'react-native';
import { cancelWake, maySleep, onWake, stayAwake, wakeIn } from './core';
import { onWater, reload } from './data';
import { noted } from './db';
import { log } from './log';
import { onDrink } from './widgets';
import { sync } from './server';
import { keepAgain } from './store';
import { isErrand, isFresh, release, syncQuietly, waterNews } from './watch';

/** iOS stops a closed app after about 30 seconds. Let go of the watch properly before that. */
const LONGEST = 25_000;
const RETRY = 3000;
const EVERY = 45 * 60;
/** Back after this long, the watch is always read, also when that happened in the background a moment ago */
const AWAY = 30 * 60_000;
/** Several taps in a row are one change */
const TAPPING = 2000;

const open = () => AppState.currentState === 'active';

type What = 'all' | 'water';
let going: Promise<void> | null = null;
let signedIn = false;
/** Something came up during a sync that may have been past it already */
let again: { why: string; what: What } | null = null;

/** One at a time: closing the app during a sync only makes sure that it can finish */
function auto(why: string, what: What = 'all', long = false) {
  void stayAwake().catch(() => {});
  going ??= everything(why, what, long)
    .catch((error) => log(`✗ ${error}`))
    .finally(() => {
      going = null;
      const next = again;
      again = null;
      if (next && signedIn) auto(next.why, next.what);
      else void maySleep().catch(() => {});
    });
}

async function everything(why: string, what: What, long: boolean) {
  reload(); // the day may have changed
  const fresh = !long && isFresh();
  if (fresh) what = 'water';
  const watch = !fresh || waterNews();
  log(`Syncing by itself: ${why}${watch ? '' : ', the watch was read a moment ago'}`);
  const enough = setTimeout(() => !open() && !isErrand() && release(), LONGEST);
  try {
    if (watch && !(await syncQuietly(what)) && open()) {
      await new Promise((done) => setTimeout(done, RETRY));
      await syncQuietly(what);
    }
    await sync();
  } finally {
    clearTimeout(enough);
    const known = noted('watch');
    // From the last time everything was read: opening the app often must not put it off again and again
    const ago = isFresh() ? (Date.now() - Number(noted('synced_at'))) / 1000 : 0;
    if (known && signedIn) await wakeIn(known, EVERY - ago);
  }
}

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
  const water = (why: string) => {
    if (going) again = { why, what: 'water' };
    else auto(why, 'water');
  };
  const drinks = onDrink(() => water('water from the widget'));
  let tapping: ReturnType<typeof setTimeout> | undefined;
  onWater(() => {
    clearTimeout(tapping);
    tapping = setTimeout(() => water('water in the app'), TAPPING);
  });
  const alarm = onWake((why) => (why.startsWith('failed') ? log(`✗ Wake-up ${why}`) : auto(`45 minutes later, ${why}`, 'all', true)));
  return () => {
    signedIn = false;
    watching.remove();
    alarm.remove();
    drinks();
    clearTimeout(tapping);
    onWater(() => {});
    void cancelWake().catch(() => {});
  };
}
