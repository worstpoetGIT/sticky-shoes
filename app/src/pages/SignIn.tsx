import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { feel } from '../haptics';
import { sendCode, signIn } from '../server';
import { color } from '../theme';
import { Button, Card, Field, Label, Note } from '../ui';

export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const attempt = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setProblem('');
    try {
      await action();
      feel.done();
    } catch (error) {
      feel.failed();
      setProblem(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };
  const send = () =>
    attempt(async () => {
      await sendCode(email.trim());
      setSentTo(email.trim());
      setCode('');
    });
  const enter = (digits: string) => {
    setCode(digits);
    if (digits.length === 6 && !busy) attempt(() => signIn(sentTo!, digits));
  };

  return (
    <View style={styles.page}>
      <Image source={require('../../assets/icon.png')} style={styles.icon} />
      <Text style={styles.title}>Sticky Shoes</Text>
      {sentTo === null ? (
        <>
          {/* On the page itself: an address does not fit into a card */}
          <View style={styles.email}>
            <Label>Your email</Label>
            <Field
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={send}
              placeholder="name@example.com"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              style={styles.address}
            />
          </View>
          <Button strong title={busy ? 'Sending…' : 'Send me a code'} onPress={send} disabled={busy || !email.includes('@')} />
          <Note>New here or coming back, it is the same: we send you a code, no password. Your data is kept on the Sticky Shoes server, with a copy on this phone.</Note>
        </>
      ) : (
        <>
          <Note>We sent a code to {sentTo}</Note>
          <Card style={styles.middle}>
            <Label>Code</Label>
            <Field
              autoFocus
              value={code}
              onChangeText={(text) => enter(text.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              style={styles.code}
            />
          </Card>
          <Button strong title={busy ? 'Signing in…' : 'Sign in'} onPress={() => enter(code)} disabled={busy || code.length !== 6} />
          <Button title="Send a new code" onPress={send} disabled={busy} />
          <Button title="Use another email" onPress={() => setSentTo(null)} disabled={busy} />
        </>
      )}
      {problem !== '' && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 14, paddingTop: 50 },
  icon: { width: 96, height: 96, borderRadius: 22, alignSelf: 'center' },
  title: { color: color.text, fontSize: 30, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  email: { alignItems: 'center', gap: 4 },
  address: { alignSelf: 'stretch', fontSize: 22, textAlign: 'center' },
  middle: { alignSelf: 'center' },
  code: { fontSize: 25, fontWeight: '700', letterSpacing: 5 },
  problem: { color: color.red, fontSize: 15, textAlign: 'center' },
});
