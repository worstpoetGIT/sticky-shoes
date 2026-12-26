// The widgets on the home screen: gives them their numbers, and takes over the drinks that were tapped there
import { AppState } from 'react-native';
import { onWidgetDrink, widgets } from './core';
import { getData, onData, saveDrinks } from './data';
import { noted } from './db';
import { log } from './log';
import { widgetOf } from './air/widget';
import { shownOf } from './shown';
import { forecastNow, onWeather } from './weather';

/** iOS draws a widget only some 40 to 70 times a day while the app is not open. A little less than the time between two syncs, so that each can show the rings. */
const OFTEN = 19 * 60_000;
let last = '';
let lastWater = '';
let lastRest = '';
let restAt = 0;
let waterAt = 0;
let lastDrunk = -1;
let warned = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function show(took: string[] = []) {
  const shown = noted('email') ? shownOf(getData()) : null;
  const text = JSON.stringify(shown);
  const { drinks, goal, bottle, ...rest } = shown ?? {};
  const [water, other] = [JSON.stringify([shown?.day, drinks, goal, bottle]), JSON.stringify(rest)];
  const kinds: ('water' | 'today')[] = [];
  if (water !== lastWater) kinds.push('water');
  if (other !== lastRest && (AppState.currentState !== 'background' || Date.now() - restAt > OFTEN)) kinds.push('today');
  if (text === last && !took.length && !kinds.length) return;
  last = text;
  lastWater = water;
  if (kinds.includes('water')) waterAt = Date.now();
  if (kinds.includes('today')) [lastRest, restAt] = [other, Date.now()];
  const drunk = shown?.drinks.reduce((total, drink) => total + drink.ml, 0) ?? 0;
  if (drunk !== lastDrunk) log(`Widget now shows ${drunk} ml`);
  lastDrunk = drunk;
  if (!widgets.show(shown, took, kinds) && !warned) {
    warned = true;
    log('✗ Widgets: this signature has no App Group, so they stay empty');
  }
}

let lastSky: string | null | undefined;
let skyAt = 0;
let skyTimer: ReturnType<typeof setTimeout> | undefined;
/** The weather has its own widget. It knows the next hours, so it is told less often than the water. */
function showSky() {
  const forecast = noted('email') ? forecastNow() : undefined;
  const text = forecast ? JSON.stringify(widgetOf(forecast)) : null;
  if (text === lastSky || (AppState.currentState === 'background' && Date.now() - skyAt < OFTEN)) return;
  lastSky = text;
  skyAt = Date.now();
  widgets.sky(text);
}
onWeather(() => {
  clearTimeout(skyTimer);
  skyTimer = setTimeout(showSky, 200);
});

/** Once more, also when nothing changed: iOS may have skipped drawing what came while the app was closed */
function redraw() {
  lastWater = lastRest = '';
  restAt = 0;
  show();
  showSky();
}

/** iOS may put off drawing the widget, or leave it out, while the app is closed: then it is asked again */
export function check() {
  const drawn = widgets.drawn();
  if (drawn === null || lastDrunk < 0 || drawn === lastDrunk || Date.now() - waterAt < 5000) return;
  log(`Widget still shows ${drawn} ml, asking iOS again`);
  lastWater = '';
  show();
}

/** Drinks from the widget. Into the app first and only then off the list: stopped in between, the same drink comes again and is known by its id */
export function take() {
  const taps = noted('email') ? widgets.taps() : [];
  if (!taps.length) return;
  log(`Widget: ${taps.map(({ ml, gone }) => (gone ? -ml : ml)).join(', ')} ml`);
  saveDrinks(taps.map(({ id, ml, time, gone }) => [id, ml, Math.floor(time), gone ? 1 : 0]));
  show(taps.map(({ key }) => key));
}

const listeners = new Set<() => void>();
/** After a tap on + or -, once it is saved. Returns how to stop. */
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
  timer = setTimeout(show, 50);
});
// The home screen comes next, and iOS stops the timer above when it does
AppState.addEventListener('change', (now) => void (now !== 'active' && redraw()));
take();
show();
showSky();
