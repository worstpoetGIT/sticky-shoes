// Asks our server what is in a meal, see server/src/food.rs. Only the words go there, or a photo with them.
import { lookAtCredits } from './credits';
import { note, noted } from './db';
import { useEffect, useSyncExternalStore } from 'react';
import { log } from './log';
import { askServer, Refused } from './server';

export type WorkedOut = { grams: number; low: number; likely: number; high: number; protein: number; fat: number; carbs: number; /** Not there from an older server, or an answer it kept from then */ fibre?: number; left: number; photos_left: number; known: boolean; /** What is on the photo */ name?: string };

const OPEN = 'food_open';
let looked = false;
const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
const keepOpen = (open: boolean) => {
  note(OPEN, open ? 'yes' : '');
  listeners.forEach((tell) => tell());
};
/** Whether this person may ask. Looked up once, when the page with the food opens. */
export function useMayAsk(signedIn = true) {
  useEffect(() => {
    if (looked || !signedIn) return;
    looked = true;
    askServer('/food').then(() => keepOpen(true), (error) => {
      looked = false;
      if (error instanceof Refused) keepOpen(false);
      else log(`Asking about food: ${error}`);
    });
  }, [signedIn]);
  return useSyncExternalStore(subscribe, () => noted(OPEN) === 'yes');
}

/** Several photos are of the same meal, and one question */
export async function workOut(text: string, photos: string[] = []): Promise<WorkedOut> {
  const answer = await askServer<WorkedOut>('/food', photos.length > 1 ? { text, photos } : photos.length ? { text, photo: photos[0] } : { text }).finally(() => void lookAtCredits());
  if (!(answer.likely > 0)) throw new Error('Google sees no food in that.');
  return answer;
}
