import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { MOST_A_MONTH, NAMES, type Provider } from '../air/turns';
import { feel } from '../haptics';
import { color } from '../theme';
import { Button, Card, Choice, Field, Grid, Label, Note, Section, Status } from '../ui';
import { chooseProvider, heldNow, useWeather } from '../weather';
import { chosenProvider, forgetGoogleKey, googleCalls, googleKey, PROVIDERS, saveGoogleKey } from '../weatherFrom';

const ABOUT: Record<Provider, string> = {
  apple: 'The same weather as in the Weather app of your iPhone. It needs no key, but the signature of our app has to allow it.',
  google: 'Needs your own free key from Google. It stays in the Keychain of this phone.',
  meteo: 'Five weather services together: the British, German, European, French and Canadian one.',
};

/** Where the weather comes from: on the page, on the widgets and on the watch */
export function WeatherFrom() {
  const { loading } = useWeather();
  const [chosen, setChosen] = useState(chosenProvider);
  const [has, setHas] = useState<boolean>();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => void googleKey().then((key) => setHas(!!key)), []);
  const why = heldNow()?.why;

  const choose = (name: string) => {
    const next = PROVIDERS.find((one) => NAMES[one] === name) ?? chosen;
    setChosen(next);
    void chooseProvider(next);
  };
  const save = async () => {
    setBusy(true);
    setProblem('');
    try {
      await saveGoogleKey(typed);
      setTyped('');
      setHas(true);
      feel.done();
      void chooseProvider('meteo').then(() => chooseProvider('google'));
    } catch (error) {
      feel.failed();
      setProblem(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  return (
    <>
      <Section>WEATHER FROM</Section>
      <Choice options={PROVIDERS.map((one) => NAMES[one])} chosen={NAMES[chosen]} onChoose={choose} />
      <Note>{ABOUT[chosen]} In Ireland the warnings and the report are from Met Éireann, and everywhere the radar says whether it rains right now.</Note>
      {why && !loading && <Status failed>{why} The weather is from Open-Meteo for now.</Status>}
      {chosen === 'google' && has === false && (
        <>
          <Grid>
            <Card style={{ width: '100%' }}>
              <Label>Your key from Google</Label>
              <Field value={typed} onChangeText={setTyped} placeholder="AIza…" autoCapitalize="none" autoCorrect={false} secureTextEntry maxLength={80} />
            </Card>
          </Grid>
          {busy ? <ActivityIndicator color={color.dim} /> : <Button strong title="Use this key" onPress={() => void save()} disabled={typed.trim().length < 20} />}
          {problem !== '' && <Status failed>{problem}</Status>}
        </>
      )}
      {chosen === 'google' && has && (
        <>
          <Note>{`This phone asked Google ${googleCalls()} times this month. It stops at ${MOST_A_MONTH}, so that the free questions are enough for all of you.`}</Note>
          <Button small title="Remove the key" onPress={() => void forgetGoogleKey().then(() => setHas(false))} />
        </>
      )}
    </>
  );
}
