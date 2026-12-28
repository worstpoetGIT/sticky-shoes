import { StyleSheet, View } from 'react-native';
import { advise, useAdvising, useEditing } from '../advice';
import { hasWish, isTaken, LOOKS, MOST_WORDS, reasonFor, taking } from '../coach';
import { saveSettings, useData } from '../data';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Fact, Grid, Head, Label, Note, Section, Status, Tile, Words } from '../ui';
import { useMayAsk } from '../workOut';
import type { Open } from '../../App';
import { TargetWeight, type Edit } from './forms';
import { number } from './Today';

/** How somebody wants their body to be. A second tap takes it back. */
export function Looks({ settings: { coach }, change }: Edit) {
  const { look = '', words = '' } = coach ?? {};
  return (
    <>
      <Card style={styles.wide}>
        <Label>No embarrassments with fat</Label>
        <Words value={words} onDone={(words) => change({ coach: { ...coach, look, words } })} placeholder="I want my belly gone and nice arms" most={MOST_WORDS} />
      </Card>
      <Section>OR TAP ONE</Section>
      <Grid>
        {LOOKS.map(([name, about]) => (
          <Tile key={name} title={name === look ? `✓ ${name}` : name} value={about} tint={name === look ? color.green : color.text} onPress={() => change({ coach: { ...coach, look: name === look ? '' : name } })} />
        ))}
      </Grid>
      <Note>Google works out your goals from this. It gets your age, sex, height, weight, target and how much you move, but never your name or email. Leave it empty if you do not want that.</Note>
    </>
  );
}

/** Everyone is asked once. Later it is in Food, under Goals. */
export function Body({ close }: { close: () => void }) {
  const { settings } = useData();
  useEditing();
  const edit = { settings, change: saveSettings };
  return (
    <>
      <Head title="Your body"><Button small title="Done" onPress={close} /></Head>
      <Note>How do you want your body to be?</Note>
      <Looks {...edit} />
      <Section>TARGET WEIGHT</Section>
      <TargetWeight {...edit} />
      <Button strong title="Done" onPress={close} />
    </>
  );
}

/** What Google suggests. It only becomes a goal with a tap. */
export function Suggested({ open }: { open: Open }) {
  const data = useData();
  const { settings } = data;
  const { busy, failed } = useAdvising();
  const may = useMayAsk();
  const { coach } = settings;
  if (!may) return null;
  const { advice } = coach ?? {};
  const wish = hasWish(coach);
  const reason = reasonFor(data);
  const fresh = advice && advice.of === reason;
  const taken = advice && isTaken(settings, advice);
  return (
    <>
      <Section>YOUR BODY</Section>
      <Grid>
        <Tile title={wish ? coach.look || 'As you said' : 'How do you want your body to be?'} value={wish ? coach.words || 'Tap to change it' : 'Then Google works out your goals'} tint={wish ? color.text : color.blue} onPress={() => open('body')} />
      </Grid>
      {wish && advice && (
        <>
          <Section>SUGGESTIONS</Section>
          <Grid>
            <Fact name={advice.eatGym ? 'Eat, normal day' : 'Eat'} tint={color.orange} value={number(advice.eat)} unit="kcal" />
            {advice.eatGym && <Fact name="Eat, gym day" tint={color.orange} value={number(advice.eatGym)} unit="kcal" />}
            <Fact name={advice.moveGym ? 'Move, normal day' : 'Move'} tint={color.red} value={number(advice.move)} unit="kcal" />
            {advice.moveGym && <Fact name="Move, gym day" tint={color.red} value={number(advice.moveGym)} unit="kcal" />}
            <Fact name="Protein" tint={color.blue} value={number(advice.protein)} unit="g" />
          </Grid>
          <Note>{advice.why}</Note>
        </>
      )}
      {busy && <Status>Google works out your goals…</Status>}
      {!busy && wish && !reason && <Note>Set how much you want to lose or gain in Food, under Goals, then Google can work out your goals.</Note>}
      {!busy && reason && !fresh && failed !== '' && (
        <View>
          <Status failed>{failed}</Status>
          <Button small title="Try again" onPress={() => void advise()} />
        </View>
      )}
      {wish && advice && !busy && (taken ? (
        <Status>These are your goals now.</Status>
      ) : (
        <Button
          strong
          title="Use these goals"
          onPress={() => {
            saveSettings(taking(settings, advice));
            feel.done();
          }}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
});
