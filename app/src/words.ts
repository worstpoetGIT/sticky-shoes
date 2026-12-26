import { Platform } from 'react-native';

/** What we call the phone in our app */
export const PHONE = Platform.OS === 'ios' ? 'iPhone' : 'phone';
