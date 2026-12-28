import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { askedToday, dollars, lookAtCredits, tellBalance, useCredits } from '../credits';
import { feel } from '../haptics';
import { color } from '../theme';
import { Button, Card, Fact, Field, Grid, Head, Label, Note, Section, Status } from '../ui';

/** "gemini-3.5-flash-lite" as people say it */
const nameOf = (model: string) => model.replace(/^gemini-/, '').split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

/** Only for whoever pays Google */
export function Credits({ close }: { close: () => void }) {
  const credits = useCredits();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  useEffect(() => void lookAtCredits(), []);
  if (!credits) return <Head title="Credits"><Button small title="Done" onPress={close} /></Head>;
  const { paid, spent, month, models, weather, weather_most } = credits;
  const save = () =>
    tellBalance(Number(typed)).then(() => {
      setTyped('');
      setProblem('');
      feel.done();
    }, (error) => setProblem(error instanceof Error ? error.message : String(error)));
  return (
    <>
      <Head title="Credits"><Button small title="Done" onPress={close} /></Head>
      <Section>FOOD, BY GEMINI</Section>
      <Grid>
        <Fact name="Left" value={paid ? `≈ ${dollars(paid - spent)}` : '–'} under={paid ? 'counted by our server' : 'nothing paid in yet'} tint={color.green} />
        <Fact name="Last 30 days" value={`≈ ${dollars(month)}`} under={`${askedToday(credits)} questions today`} tint={color.orange} />
        {models.map(({ name, asked, late, cost }) => (
          <Fact key={name} name={nameOf(name)} value={String(asked)} unit="asked" under={`≈ ${dollars(cost)}${late ? `, ${late} too slow` : ''}, in 30 days`} />
        ))}
      </Grid>
      <Section>WHAT GOOGLE SHOWS</Section>
      <Grid>
        <Card style={styles.wide}>
          <Label>Your balance in Google AI Studio, in dollars</Label>
          <Field value={typed} onChangeText={(text) => setTyped(text.replace(',', '.').replace(/[^\d.]/g, ''))} placeholder="5.00" keyboardType="decimal-pad" maxLength={7} />
        </Card>
      </Grid>
      <Button strong title="Count from here" onPress={() => void save()} disabled={!(Number(typed) > 0)} />
      {problem !== '' && <Status failed>{problem}</Status>}
      <Note>Google does not tell other apps the balance. Our server adds up what every answer cost and takes it off the amount you type here. Do it after you paid in, and whenever the two are apart.</Note>
      <Section>WEATHER, BY GOOGLE</Section>
      <Grid>
        <Fact name="Today" value={`${weather}`} unit={`of ${weather_most}`} under="free questions, for all of you" tint={color.blue} />
      </Grid>
    </>
  );
}

const styles = StyleSheet.create({ wide: { width: '100%' } });
