// What the phone asks before it lets the app do something
import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import { Linking, Platform } from 'react-native';
import { battery } from './battery';
import { live, notices } from './core';

/** `ask`: not asked yet. After a no, only the settings of the phone can change it. */
export type Allowed = 'yes' | 'ask' | 'no';
type Answer = { granted: boolean; canAskAgain: boolean };
const read = ({ granted, canAskAgain }: Answer): Allowed => (granted ? 'yes' : canAskAgain ? 'ask' : 'no');

type Permission = { id: 'gps' | 'steps' | 'live' | 'notices' | 'battery'; name: string; why: string; look: () => Promise<Allowed>; ask: () => Promise<Allowed> };
/** On Android a running session is a notification, so there it needs no line of its own */
const ALL: Permission[] = [
  {
    id: 'gps',
    name: 'Location',
    why: 'Shows you on the map, measures how far you go while a session runs, and gets the weather for the place where you are.',
    look: async () => read(await Location.getForegroundPermissionsAsync()),
    ask: async () => read(await Location.requestForegroundPermissionsAsync()),
  },
  {
    id: 'steps',
    name: 'Health and fitness',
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
    id: 'battery',
    name: 'Battery',
    why: 'Lets a session go on while your phone is locked in your pocket. Some phones stop an app that is not allowed to.',
    look: async (): Promise<Allowed> => (battery.free() ? 'yes' : 'ask'),
    ask: async (): Promise<Allowed> => {
      battery.allow();
      return 'ask';
    },
  },
  {
    id: 'notices',
    name: 'Notifications',
    why: `Reminds you of your gym day and the meals you planned. You choose which ones in Settings.${Platform.OS === 'ios' ? '' : ' It also shows a running session on your lock screen, with Pause and Stop.'}`,
    look: (): Promise<Allowed> => notices.allowed(),
    ask: async (): Promise<Allowed> => ((await notices.allow()) ? 'yes' : 'no'),
  },
];
export const PERMISSIONS = ALL.filter(({ id }) => id !== (Platform.OS === 'ios' ? 'battery' : 'live'));

export const openPhoneSettings = () => void Linking.openSettings();
