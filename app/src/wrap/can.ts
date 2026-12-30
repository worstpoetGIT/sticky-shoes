import { native } from '../native';

/** The figures are unpacked by the phone itself. That part is only written for the iPhone so far. */
export const canWrap = typeof native.bundled === 'function';
