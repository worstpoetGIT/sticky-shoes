import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { askedToday, dollars, lookAtCredits, tellBalance, useCredits } from '../credits';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Fact, Field, Grid, Head, Label, Note, Status } from '../ui';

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
  useEffect(() => void lookAtCredits(), []);
  if (!credits) return <Head title="Credits"><Button small title="Done" onPress={close} /></Head>;
  const { paid, spent, month, models, weather, weather_most } = credits;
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
        <Text style={styles.left}>{paid ? dollars(paid - spent) : '–'}</Text>
        <Text style={styles.soft}>{paid ? `${dollars(spent)} used of ${dollars(paid)}. Goes down with every answer.` : 'Nothing paid in yet.'}</Text>
      </Card>
      <Grid>
        <Fact name="Today" value={String(askedToday(credits))} unit={askedToday(credits) === 1 ? 'question' : 'questions'} tint={color.orange} />
        <Fact name="Last 30 days" value={cents(month)} tint={color.orange} />
        {models.map(({ name, asked, late, cost }) => (
          <Fact key={name} name={nameOf(name)} value={String(asked)} unit="asked" under={`${cents(cost)}${late ? `, ${late} too slow` : ''}, in 30 days`} />
        ))}
        <Fact name="Google weather, today" value={`${weather}`} unit={`of ${weather_most}`} under="free, for all of you" tint={color.blue} />
      </Grid>
      {!paying ? (
        <Button title="I added credits" onPress={() => setPaying(true)} />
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
      <Note>Google shows the balance only on its own page and gives it to no app. Our server knows what every answer cost and takes it off. If the two are ever apart, tap "I added credits" and type what Google shows.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
  left: { color: color.green, fontSize: 52, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  soft: { color: color.dim, fontSize: 14 },
});
