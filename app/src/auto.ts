// Syncing without a tap: when the app opens, when it closes, and about every hour
import { AppState } from 'react-native';
import { cancelWake, maySleep, onWake, stayAwake, wakeIn } from './core';
import { reload } from './data';
import { noted } from './db';
import { log } from './log';
import { onDrink } from './widgets';
import { sync } from './server';
import { keepAgain } from './store';
import { isErrand, release, syncQuietly } from './watch';

/** iOS stops a closed app after about 30 seconds. Let go of the watch properly before that. */
const LONGEST = 25_000;
const RETRY = 3000;
const HOUR = 3600;

const open = () => AppState.currentState === 'active';

let going: Promise<void> | null = null;
let signedIn = false;
/** Something came up during a sync that may have been past it already */
let again = '';

/** One at a time: closing the app during a sync only makes sure that it can finish */
function auto(why: string) {
  void stayAwake().catch(() => {});
  going ??= everything(why)
    .catch((error) => log(`✗ ${error}`))
    .finally(() => {
      going = null;
      const why = again;
      again = '';
      if (why && signedIn) auto(why);
      else void maySleep().catch(() => {});
    });
}

async function everything(why: string) {
  log(`Syncing by itself: ${why}`);
  reload(); // the day may have changed
  const enough = setTimeout(() => !open() && !isErrand() && release(), LONGEST);
  try {
    if (!(await syncQuietly()) && open()) {
      await new Promise((done) => setTimeout(done, RETRY));
      await syncQuietly();
    }
    await sync();
  } finally {
    clearTimeout(enough);
    const watch = noted('watch');
    if (watch && signedIn) await wakeIn(watch, HOUR);
  }
}

/** While signed in. Returns how to stop. */
export function syncByItself() {
  signedIn = true;
  // Control Centre or a message only makes the app inactive: that is not closing it
  let away = AppState.currentState === 'background';
  void keepAgain()
    .catch((error) => log(`✗ Keychain: ${error}`))
    .then(() => auto(away ? 'woken by iOS' : 'opened'));
  const watching = AppState.addEventListener('change', (now) => {
    if (now === 'background') {
      away = true;
      auto('closed');
    } else if (now === 'active' && away) {
      away = false;
      auto('opened');
    }
  });
  const drinks = onDrink(() => {
    if (going) again = 'water from the widget';
    else auto('water from the widget');
  });
  const alarm = onWake((why) => (why.startsWith('failed') ? log(`✗ Hourly wake-up ${why}`) : auto(`an hour later, ${why}`)));
  return () => {
    signedIn = false;
    watching.remove();
    alarm.remove();
    drinks();
    void cancelWake().catch(() => {});
  };
}
