import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Label, Note } from '../ui';

/** Signing in with a code by email: first the address, then the six digits */
export function EmailCode({ start = '', label = 'Your email', note, button = 'Sign in', send, enter }: {
  start?: string;
  label?: string;
  note: string;
  button?: string;
  send: (email: string) => Promise<unknown>;
  enter: (email: string, code: string) => Promise<unknown>;
}) {
  const [email, setEmail] = useState(start);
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
  const ask = () =>
    attempt(async () => {
      await send(email.trim());
      setSentTo(email.trim());
      setCode('');
    });
  const type = (digits: string) => {
    setCode(digits);
    if (digits.length === 6 && !busy) attempt(() => enter(sentTo!, digits));
  };

  return (
    <>
      {sentTo === null ? (
        <>
          {/* On the page itself: an address does not fit into a card */}
          <View style={styles.email}>
            <Label>{label}</Label>
            <Field
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={ask}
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
          <Button strong title={busy ? 'Sending…' : 'Send me a code'} onPress={ask} disabled={busy || !email.includes('@')} />
          <Note>{note}</Note>
        </>
      ) : (
        <>
          <Note>We sent a code to {sentTo}</Note>
          <Card style={styles.middle}>
            <Label>Code</Label>
            <Field
              autoFocus
              value={code}
              onChangeText={(text) => type(text.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              style={styles.code}
            />
          </Card>
          <Button strong title={busy ? 'One moment…' : button} onPress={() => type(code)} disabled={busy || code.length !== 6} />
          <Button title="Send a new code" onPress={ask} disabled={busy} />
          <Button title="Use another email" onPress={() => setSentTo(null)} disabled={busy} />
        </>
      )}
      {problem !== '' && <Text style={styles.problem}>{problem}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  email: { alignItems: 'center', gap: 4 },
  address: { alignSelf: 'stretch', fontSize: 22, textAlign: 'center' },
  middle: { alignSelf: 'center' },
  code: { fontSize: 25, fontWeight: '700', letterSpacing: 5 },
  problem: { color: color.red, fontSize: 15, textAlign: 'center' },
});
