import { Linking, StyleSheet, View } from 'react-native';
import type { Level } from '../air/met';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Head, Label, Note, Section } from '../ui';
import { heldNow, useWeather } from '../weather';

const LEVELS: Record<Level, string> = { yellow: '#ffd60a', orange: '#ff9500', red: '#ff3b30' };
const NAMES: Record<string, string> = { today: 'TODAY', tonight: 'TONIGHT', tomorrow: 'TOMORROW', outlook: 'THE NEXT DAYS' };
const time = (at: number) => new Date(at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/** The warnings and the report of Met Éireann, word for word */
export function Report({ close }: { close: () => void }) {
  useWeather();
  const met = heldNow()?.met;
  return (
    <>
      <Head over="Met Éireann" title="Report"><Button small title="Done" onPress={close} /></Head>
      <Section>WARNINGS</Section>
      {!met?.warnings.length && <Note>{met ? 'There are no weather warnings for the land right now.' : 'Met Éireann did not answer. Look on met.ie.'}</Note>}
      {met?.warnings.map((one) => (
        <Card key={one.id} style={styles.whole}>
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: LEVELS[one.level] }]} />
            <Label>{one.headline}</Label>
          </View>
          <Text style={styles.dim}>{time(one.from)} to {time(one.to)}{one.here ? '' : ', not where you are'}</Text>
          {one.text !== '' && <Text style={styles.text}>{one.text}</Text>}
        </Card>
      ))}
      {met?.report?.parts.map(({ name, text }) => (
        <View key={name} style={styles.part}>
          <Section>{NAMES[name] ?? name.toUpperCase()}</Section>
          <Card style={styles.whole}><Text style={styles.text}>{text}</Text></Card>
        </View>
      ))}
      {met?.report && <Note>{`Written by the meteorologists of Met Éireann for all of Ireland, ${time(met.report.issued)}.`}</Note>}
      <Note>Copyright Met Éireann, source met.ie, under its open data licence. Met Éireann does not accept any liability for errors or omissions in the data.</Note>
      <Button small title="Open met.ie" onPress={() => void Linking.openURL('https://www.met.ie/warnings')} />
    </>
  );
}

const styles = StyleSheet.create({
  whole: { width: '100%' },
  part: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dim: { color: color.dim, fontSize: 13 },
  text: { color: color.text, fontSize: 15, lineHeight: 21 },
});
