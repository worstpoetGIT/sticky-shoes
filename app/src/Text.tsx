import { createContext, useContext } from 'react';
import { Platform, StyleSheet, Text as PlainText, TextInput as PlainInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native';
import { lettered } from './letters';

const Inside = createContext(false);

/** In place of the ones of React Native, so that all of our app has the same letters, see letters.ts */
export function Text({ style, children, ...rest }: TextProps) {
  const inside = useContext(Inside);
  const text = <PlainText {...rest} style={lettered(StyleSheet.flatten(style) ?? {}, inside)}>{children}</PlainText>;
  return inside ? text : <Inside.Provider value>{text}</Inside.Provider>;
}

/** Android puts room of its own around what is typed, and centres several lines: on an iPhone they begin where everything else begins */
const PLAIN: TextStyle = Platform.OS === 'android' ? { padding: 0, includeFontPadding: false, textAlignVertical: 'top' } : {};
export const TextInput = ({ style, ...rest }: TextInputProps) => <PlainInput {...rest} style={{ ...PLAIN, ...lettered(StyleSheet.flatten(style) ?? {}) }} />;
