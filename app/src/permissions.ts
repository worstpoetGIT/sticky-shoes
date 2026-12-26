// What the phone asks before it lets the app do something
import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import { Linking } from 'react-native';
import { live, notices } from './core';

/** `ask`: not asked yet. After a no, only the settings of the phone can change it. */
export type Allowed = 'yes' | 'ask' | 'no';
type Answer = { granted: boolean; canAskAgain: boolean };
const read = ({ granted, canAskAgain }: Answer): Allowed => (granted ? 'yes' : canAskAgain ? 'ask' : 'no');

export const PERMISSIONS = [
  {
    id: 'gps',
    name: 'Location',
    why: 'Shows you on the map, measures how far you go while a session runs, and gets the weather for the place where you are.',
    look: async () => read(await Location.getForegroundPermissionsAsync()),
    ask: async () => read(await Location.requestForegroundPermissionsAsync()),
  },
  {
    id: 'steps',
    name: 'Motion and fitness',
    why: 'Counts your steps: all day long without a watch, and with one only during a session on the phone.',
    look: async () => read(await Pedometer.getPermissionsAsync()),
    ask: async () => read(await Pedometer.requestPermissionsAsync()),
  },
  {
    // iOS has no question for this beforehand: it is on unless switched off, and iOS asks at the first card
    id: 'live',
    name: 'Live Activities',
    why: 'Shows a running session on your lock screen, with Pause and Stop. iPhone asks once more when the first one appears.',
    look: async (): Promise<Allowed> => (live.allowed() ? 'yes' : 'no'),
    ask: async (): Promise<Allowed> => (live.allowed() ? 'yes' : 'no'),
  },
  {
    id: 'notices',
    name: 'Notifications',
    why: 'Reminds you of your gym day and the meals you planned. You choose which ones in Settings.',
    look: (): Promise<Allowed> => notices.allowed(),
    ask: async (): Promise<Allowed> => ((await notices.allow()) ? 'yes' : 'no'),
  },
] as const;

export const openPhoneSettings = () => void Linking.openSettings();
