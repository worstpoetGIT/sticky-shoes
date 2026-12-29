// Whether the film of the opening is still on the screen. It plays by itself, see Opening.swift and Opening.kt: the app only says when it is
// ready behind it. Questions of the phone, syncing and the like wait until it is over.
import { useSyncExternalStore } from 'react';
import { opening } from './core';
import { log } from './log';

/** Once work has begun it goes on */
let working = false;
/** So long after the start it is certain whether somebody looks: iOS and Android also start the app by themselves, without an opening */
const MOMENT = 700;
/** Whatever goes wrong: the app works */
const LONGEST = 13_000;

const listeners = new Set<() => void>();
const work = () => {
  if (working) return;
  working = true;
  [...listeners].forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
opening.onOver(work);
setTimeout(() => void opening.on().then((on) => on || work(), work), MOMENT);
setTimeout(work, LONGEST);

export const useMayWork = () => useSyncExternalStore(subscribe, () => working);
/** At once, or when the opening is over */
export function whenOpen(then: () => void) {
  if (working) return then();
  const stop = subscribe(() => {
    stop();
    then();
  });
}

let told = false;
/** The pages stand behind it */
export function openingReady() {
  if (told) return;
  told = true;
  log(`The pages stood ${Math.round(performance.now())} ms after our code began`);
  void opening.ready().catch(() => {});
}
/** Whoever tapped a notification or the weather widget wants to see that */
export const skipOpening = () => void (working || opening.skip().catch(() => {}));
