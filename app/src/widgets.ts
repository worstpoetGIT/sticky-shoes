// The widgets on the home screen: gives them their numbers, and takes over the drinks that were tapped there
import { onWidgetDrink, widgets } from './core';
import { getData, onData, saveDrinks } from './data';
import { noted } from './db';
import { log } from './log';
import { shownOf } from './shown';

let last = '';
let warned = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function show(took: string[] = []) {
  const shown = noted('email') ? shownOf(getData()) : null;
  const text = JSON.stringify(shown);
  if (text === last && !took.length) return;
  last = text;
  if (!widgets.show(shown, took) && !warned) {
    warned = true;
    log('✗ Widgets: this signature has no App Group, so they stay empty');
  }
}

/** Once more, also when nothing changed: iOS may have skipped drawing what came while the app was closed */
export function redraw() {
  last = '';
  show();
}

/** Drinks from the widget. Into the app first and only then off the list: stopped in between, the same drink comes again and is known by its id */
export function take() {
  const drinks = noted('email') ? widgets.drinks() : [];
  if (!drinks.length) return;
  log(`Widget: ${drinks.length} drink(s)`);
  saveDrinks(drinks.map(({ id, ml, time }) => [id, ml, Math.floor(time), 0]));
  show(drinks.map(({ id }) => id));
}

const listeners = new Set<() => void>();
/** After a tap on the +, once the drink is saved. Returns how to stop. */
export function onDrink(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

onWidgetDrink(() => {
  take();
  listeners.forEach((tell) => tell());
});
// A sync changes many things in a row
onData(() => {
  clearTimeout(timer);
  timer = setTimeout(show, 150);
});
take();
show();
