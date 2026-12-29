// The questions of the phone: may our app know where you are, count, and notify? A phone lets us ask each of them only once.
import { hasWatch } from './data';
import { note, noted } from './db';
import { log } from './log';
import { PERMISSIONS } from './permissions';
import { readPhone } from './phone';

const ASKED = 'asked_all';

/** One after the other, and only what was never asked. A no is an answer too: the app works without, only with less. */
export async function askAll(watchless: boolean) {
  note(ASKED, 'yes');
  // The battery of Android opens a page of the phone, so that one stays a button
  for (const { id, look, ask } of PERMISSIONS) {
    if (id === 'battery' || id === 'live' || (id === 'steps' && !watchless)) continue;
    try {
      if ((await look()) === 'ask') log(`Asked for ${id}: ${await ask()}`);
    } catch (error) {
      log(`✗ Asking for ${id}: ${error}`);
    }
  }
  await readPhone('now');
}

/** For whoever signs in with an account that is set up already: they never see the page with the permissions */
export const askOnce = () => (noted(ASKED) ? Promise.resolve() : askAll(!hasWatch()));
