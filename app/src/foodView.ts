// Which part of the Food tab is shown. Other pages open one of them too.
import { useSyncExternalStore } from 'react';

export const FOOD_VIEWS = ['Log', 'Plan', 'Goals'] as const;
export type FoodView = (typeof FOOD_VIEWS)[number];

let view: FoodView = 'Log';
const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useFoodView = () => useSyncExternalStore(subscribe, () => view);
export function showFood(next: FoodView) {
  view = next;
  listeners.forEach((tell) => tell());
}
