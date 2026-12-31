import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { askedToday, dollars, lookAtCredits, seenAtGoogle, tellBalance, useCredits } from '../credits';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Fact, Field, Grid, Head, Label, Note, Status } from '../ui';
import { FromGoogle } from './FromGoogle';

/** "gemini-3.5-flash-lite" as people say it */
const nameOf = (model: string) => model.replace(/^gemini-/, '').split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

/** One answer costs less than a cent */
const cents = (millionths: number) => (millionths > 0 && millionths < 10_000 ? 'under $0.01' : dollars(millionths));

/** Only for whoever pays Google */
export function Credits({ close }: { close: () => void }) {
  const credits = useCredits();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [paying, setPaying] = useState(false);
  // Google is looked at with every visit to this page, once somebody has signed in there
  const [google, setGoogle] = useState<'idle' | 'looking' | 'open'>(() => (seenAtGoogle() ? 'looking' : 'idle'));
  const [why, setWhy] = useState('');
  useEffect(() => void lookAtCredits(), []);
  if (!credits) return <Head title="Credits"><Button small title="Done" onPress={close} /></Head>;
  const { paid, spent, month, models } = credits;
  const at = seenAtGoogle();
  const read = (left: number) =>
    tellBalance(Math.max(0, left)).then(() => {
      setWhy('');
      setProblem('');
      setGoogle('idle');
      feel.done();
    }, (error) => {
      setWhy(error instanceof Error ? error.message : String(error));
      setGoogle('idle');
    });
  const failed = (said: string) => {
    setWhy(said);
    setGoogle('idle');
  };
  const save = () =>
    tellBalance(Number(typed)).then(() => {
      setTyped('');
      setProblem('');
      setPaying(false);
      feel.done();
    }, (error) => setProblem(error instanceof Error ? error.message : String(error)));
  return (
    <>
      <Head title="Credits"><Button small title="Done" onPress={close} /></Head>
      <Card style={styles.wide}>
        <Label>Left for Gemini</Label>
        <Text style={styles.left}>{at ? dollars(paid - spent) : '–'}</Text>
        <Text style={styles.soft}>
          {google === 'looking' ? 'Looking at Google…' : at ? `Google showed this ${at}. Every answer since then is taken off.` : 'Not read from Google yet.'}
        </Text>
      </Card>
      <Grid>
        <Fact name="Today" value={String(askedToday(credits))} unit={askedToday(credits) === 1 ? 'question' : 'questions'} tint={color.orange} />
        <Fact name="Last 30 days" value={cents(month)} tint={color.orange} />
        {models.map(({ name, asked, late, cost }) => (
          <Fact key={name} name={nameOf(name)} value={String(asked)} unit="asked" under={`${cents(cost)}${late ? `, ${late} too slow` : ''}, in 30 days`} />
        ))}
      </Grid>
      {google === 'looking' && <FromGoogle key="look" seen={false} onRead={read} onAsked={() => failed('Google wants you to sign in again.')} onFailed={failed} close={() => setGoogle('idle')} />}
      {google === 'open' && <FromGoogle key="open" seen onRead={read} onAsked={() => {}} onFailed={failed} close={() => setGoogle('idle')} />}
      {google !== 'looking' && <Button strong={!at || why !== ''} title={at && !why ? 'Look at Google again' : 'Get it from Google'} onPress={() => setGoogle(at && !why ? 'looking' : 'open')} />}
      {why !== '' && <Status failed>{why}</Status>}
      {!paying ? (
        why !== '' && <Button title="Type it instead" onPress={() => setPaying(true)} />
      ) : (
        <>
          <Card style={styles.wide}>
            <Label>The balance Google AI Studio shows now, in dollars</Label>
            <Field autoFocus value={typed} onChangeText={(text) => setTyped(text.replace(',', '.').replace(/[^\d.]/g, ''))} placeholder="10.00" keyboardType="decimal-pad" maxLength={7} />
          </Card>
          <Button strong title="Save" onPress={() => void save()} disabled={!(Number(typed) > 0)} />
        </>
      )}
      {problem !== '' && <Status failed>{problem}</Status>}
      <Note>Google shows the credits only on its own page. Sign in there once, and our app reads the number from that page whenever you open this one. The sign-in stays on this phone: our app sees neither your password nor your account.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
  left: { color: color.green, fontSize: 52, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  soft: { color: color.dim, fontSize: 14 },
});
