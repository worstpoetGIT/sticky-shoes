import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { saveFood, useData } from '../data';
import { feel } from '../haptics';
import { addTo, SLOTS, type Slot } from '../menu';
import { eat, PORTIONS, search, type Portion } from '../recipes';
import { useAccount } from '../server';
import { color } from '../theme';
import { Button, Choice, Field, Grid, Head, Note, Section, Status, Tile } from '../ui';
import { joinYumYum, leaveYumYum, readYumYum, sendYumYumCode, useYumYum } from '../yumyum';
import { EmailCode } from './EmailCode';
import { inside } from './Meal';
import { NAMES, savePlan } from './Menu';

/** The recipes saved in Yum Yum. A tap logs one, or puts it into the plan when `to` is a day and a meal. */
export function YumYum({ to, close }: { to?: string; close: () => void }) {
  const { email: mine } = useAccount();
  const { email, recipes, busy, problem } = useYumYum();
  const { food, today } = useData();
  const [typed, setTyped] = useState('');
  const [portion, setPortion] = useState<Portion>('1');
  const [done, setDone] = useState('');
  useEffect(() => void readYumYum(), []);

  const [day, slot] = to && to !== 'settings' ? to.split(' ') : [];
  const meal = SLOTS.find(({ id }) => id === slot);
  const found = search(recipes, typed);
  const eaten = new Set(food.filter((item) => item.day === today).map(({ name }) => name));

  const choose = (item: NonNullable<ReturnType<typeof eat>>) => {
    if (meal) savePlan((plan) => addTo(plan, Number(day), slot as Slot, item));
    else saveFood(item);
    setDone(`${item.name}: ${inside(item)}. ${meal ? `Planned for ${NAMES[Number(day)]}, ${meal.name.toLowerCase()}` : 'Logged'}.`);
    feel.done();
  };
  const disconnect = () =>
    Alert.alert('Disconnect Yum Yum?', 'What you logged stays. Nothing changes in Yum Yum.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disconnect', style: 'destructive', onPress: () => void leaveYumYum() },
    ]);

  if (!email)
    return (
      <>
        <Head over="Food" title="Yum Yum"><Button small title="Done" onPress={close} /></Head>
        {problem !== '' && <Status failed>{problem}</Status>}
        <EmailCode
          start={mine ?? ''}
          label="Your email in Yum Yum"
          button="Connect"
          note="It can be another address than the one you use here. Yum Yum sends you a code, once. Our app only reads your recipes there and never changes them."
          send={sendYumYumCode}
          enter={joinYumYum}
        />
      </>
    );
  return (
    <>
      <Head over={meal ? `${NAMES[Number(day)]}, ${meal.name}` : 'Yum Yum'} title="Your recipes"><Button small title="Done" onPress={close} /></Head>
      {problem !== '' && <Status failed>{problem}</Status>}
      {done !== '' && <Status>✓ {done}</Status>}
      <Section>HOW MANY SERVINGS</Section>
      <Choice options={PORTIONS} chosen={portion} onChoose={setPortion} />
      {recipes.length > 6 && <Field value={typed} onChangeText={setTyped} placeholder="Search your recipes" autoCorrect={false} />}
      <Grid>
        {found.map((recipe) => {
          const item = eat(recipe, portion);
          const logged = !meal && item && eaten.has(item.name);
          return (
            <Tile
              key={`${recipe.scope} ${recipe.id}`}
              title={recipe.name}
              tint={logged ? color.green : undefined}
              value={item ? `${logged ? '✓ ' : ''}${inside(item)}` : 'No calories in Yum Yum'}
              onPress={item ? () => choose(item) : undefined}
            />
          );
        })}
      </Grid>
      {!found.length && <Note>{busy ? 'Getting your recipes…' : recipes.length ? 'No recipe with that name.' : 'No recipe is saved in Yum Yum yet.'}</Note>}
      <Note>{meal ? 'Tap a recipe to plan it.' : 'Tap a recipe to log it for today.'} One serving is one stomach in Yum Yum, with the calories you see there.</Note>
      <Note>Connected with {email}</Note>
      <Button small tint={color.red} title="Disconnect" onPress={disconnect} />
    </>
  );
}
