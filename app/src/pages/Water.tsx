import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { addWater, changeWater, remove, saveSettings, useData } from '../data';
import { feel } from '../haptics';
import { Swipe } from '../Swipe';
import { color } from '../theme';
import { Button, Card, Fact, Grid, Head, Label, Note, NumberField, Section, Tile } from '../ui';
import { Wheel } from '../Wheel';
import { clock, longDate, number } from './Today';

/** Any amount: turn the wheel to it, and add it once or keep it for the + button */
export function Water({ close }: { close: () => void }) {
  const { water, settings: { bottle, water: goal }, today } = useData();
  const [ml, setMl] = useState(bottle);
  const [editing, setEditing] = useState<string>();
  const [slid, setSlid] = useState<string>();
  const drinks = water.filter((drink) => drink.day === today);
  const drunk = drinks.reduce((total, drink) => total + drink.ml, 0);
  const half = Math.round(bottle / 2);
  const stop = () => {
    setEditing(undefined);
    setMl(bottle);
  };
  const add = () => {
    if (editing) {
      changeWater(editing, ml);
      stop();
    } else addWater(ml);
    feel.done();
  };

  return (
    <>
      <Head over={longDate(new Date())} title="Water"><Button small title="Done" onPress={close} /></Head>
      <Grid>
        <Fact name="Today" tint={color.blue} value={number(drunk)} unit="ml" under={goal ? `of ${number(goal)}` : ''} />
        <Fact name="Your preset" value={number(bottle)} unit="ml" under="for every + button" />
      </Grid>
      <Section>{editing ? 'CHANGE IT TO' : 'HOW MUCH DID YOU DRINK?'}</Section>
      <Text style={styles.big} adjustsFontSizeToFit numberOfLines={1}>{number(ml)}<Text style={styles.unit}> ml</Text></Text>
      <Wheel value={ml} step={10} tint={color.blue} onChange={setMl} />
      <Button strong title={editing ? `Save ${number(ml)} ml` : `+ Add ${number(ml)} ml`} disabled={!ml} onPress={add} />
      {editing ? <Button title="Cancel" onPress={stop} /> : ml !== bottle && ml > 0 && (
        <Button
          title={`Make ${number(ml)} ml your preset`}
          onPress={() => {
            saveSettings({ bottle: ml });
            feel.done();
          }}
        />
      )}
      <Grid>
        <Tile title="Whole" value={`${number(bottle)} ml`} onPress={() => setMl(bottle)} />
        <Tile title="Half" value={`${number(half)} ml`} onPress={() => setMl(half)} />
        <Card>
          <Label>Type it, ml</Label>
          <NumberField value={ml} onDone={setMl} />
        </Card>
      </Grid>
      <Note>Drag the wheel to the right for more and to the left for less. There is no limit. Your preset is what one tap on + adds: on Today, on the widget and on the watch.</Note>
      {drinks.length > 0 && (
        <>
          <Section>TODAY</Section>
          <Grid>
            {[...drinks].reverse().map((drink) => (
              <Swipe
                key={drink.id}
                name={`${drink.ml} ml`}
                open={slid === drink.id}
                onOpen={(open) => setSlid(open ? drink.id : undefined)}
                onEdit={() => {
                  setSlid(undefined);
                  setEditing(drink.id);
                  setMl(drink.ml);
                }}
                onDelete={() => {
                  remove('water', drink.id);
                  if (editing === drink.id) stop();
                }}
              >
                <Text style={styles.name}>{number(drink.ml)} ml</Text>
                <Text style={styles.dim}>{clock(drink.time)}</Text>
              </Swipe>
            ))}
          </Grid>
          <Note>Slide a drink to the left to edit or delete it.</Note>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  big: { color: color.text, fontSize: 64, fontWeight: '800', letterSpacing: -2, textAlign: 'center', fontVariant: ['tabular-nums'] },
  unit: { color: color.dim, fontSize: 24, fontWeight: '600', letterSpacing: 0 },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
  dim: { color: color.dim, fontSize: 13 },
});
