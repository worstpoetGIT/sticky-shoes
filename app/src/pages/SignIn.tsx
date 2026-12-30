import { Image, StyleSheet, View } from 'react-native';
import { HEADING } from '../letters';
import { sendCode, signIn } from '../server';
import { Text } from '../Text';
import { color } from '../theme';
import { EmailCode } from './EmailCode';

export const SignIn = () => (
  <View style={styles.page}>
    <Image source={require('../../assets/icon-small.png')} style={styles.icon} />
    <Text style={styles.title}>Sticky Shoes</Text>
    <EmailCode
      note="New here or coming back, it is the same: we send you a code, no password. Your data is kept on the Sticky Shoes server, with a copy on this phone."
      send={sendCode}
      enter={signIn}
    />
  </View>
);

const styles = StyleSheet.create({
  page: { gap: 14, paddingTop: 50 },
  icon: { width: 96, height: 96, borderRadius: 22, alignSelf: 'center' },
  title: { color: color.text, fontFamily: HEADING, fontSize: 30, textAlign: 'center', marginBottom: 12 },
});
