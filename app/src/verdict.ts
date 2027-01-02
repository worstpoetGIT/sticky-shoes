// What our app thinks of one meal, in plain words. By the calories, because these decide about the weight.
import { dayStart } from './calc.ts';
import { MEALS, type MealName } from './foods.ts';

/** So much of a day belongs to each meal */
const SHARE = { breakfast: 0.25, lunch: 0.4, dinner: 0.35 };
/** What snacks may have of a day. The meals give it up, and only on a day with snacks. */
const SNACKS = 0.1;
/**
 * The meals of a day, and what belongs to each. Brunch is breakfast and lunch in one, so it gets what belongs to both, and they are gone.
 * Whoever had one of them as well has a smaller brunch.
 */
export function sharesOf(eaten: MealName[]): [MealName, number][] {
  const meals = mealShares(eaten);
  if (!eaten.includes('snacks')) return meals;
  const less = meals.map(([name, share]): [MealName, number] => [name, share * (1 - SNACKS)]);
  // Before dinner: that is the meal which can still make up for them
  return [...less.slice(0, -1), ['snacks', SNACKS], ...less.slice(-1)];
}
function mealShares(eaten: MealName[]): [MealName, number][] {
  const had = (name: MealName) => eaten.includes(name);
  if (!had('brunch')) return [['breakfast', SHARE.breakfast], ['lunch', SHARE.lunch], ['dinner', SHARE.dinner]];
  const both = had('breakfast') && had('lunch');
  const brunch = both ? 0.2 : (had('breakfast') ? 0 : SHARE.breakfast) + (had('lunch') ? 0 : SHARE.lunch);
  const all: [MealName, number][] = [...(had('breakfast') ? [['breakfast', SHARE.breakfast] as [MealName, number]] : []), ['brunch', brunch], ...(had('lunch') ? [['lunch', SHARE.lunch] as [MealName, number]] : []), ['dinner', SHARE.dinner]];
  const sum = all.reduce((total, [, share]) => total + share, 0);
  return all.map(([name, share]) => [name, share / sum]);
}
export type Is = 'little' | 'good' | 'much';
/** Near the mark is on the mark. Nobody has too few snacks. */
export const isIt = (kcal: number, aim: number, meal?: MealName): Is => (meal !== 'snacks' && kcal < 0.75 * aim ? 'little' : kcal <= 1.15 * aim ? 'good' : 'much');

/** Lists of different length, so that it takes long until the same words come together again */
const LITTLE = [
  'Are you mad or what? This is not enough for you.',
  'That was a snack. Where is the actual meal?',
  'A pigeon eats more than this, and it sits around all day.',
  'Starving yourself is not a diet. Go and eat something proper.',
  'Your muscles saw this plate and handed in their notice.',
  'Not sufficient. Not even close. Back to the kitchen.',
  'Who are you punishing with this? Eat.',
  'Was the plate this empty when you got it?',
  'Your stomach has filed a missing meal report.',
  'This is what a cat leaves over.',
  'You cannot build a body out of air.',
  'Brave. Also wrong. Eat more.',
  'At this rate your fridge gets more food than you do.',
  'One more meal like this and you will eat the sofa tonight.',
  'That is a starter. We are still waiting for the rest.',
  'Hunger is not a medal. Finish the job.',
  'Your body just switched to saving mode. Do not let it.',
  'A squirrel would call this rationing.',
  'You need fuel, not a tasting menu.',
  'Less is not better. Enough is better.',
  'This plate has more plate than food.',
  'Somebody forgot to eat, and it was you.',
];
const LOSING = [
  'You are really good to go. This is happy weight loss.',
  'Right on the mark. Your belly has no chance against this.',
  'Look at you, eating like somebody with a plan.',
  'Exactly enough. The weight goes, the good mood stays.',
  'Spot on. The scales are already nervous.',
  'This is how it is done. Full, happy and getting lighter.',
  'A plate like this wins every time.',
  'Not hungry, not stuffed, just right. Keep going.',
  'Your old trousers are getting their hopes up.',
  'That was a meal your future self says thank you for.',
  'Boringly perfect. The best kind of perfect.',
  'Do that three times a day and the rest happens by itself.',
  'You ate well and you still lose. That is the whole trick.',
  'The kilos did not see this one coming.',
  'Perfect portion. Somebody has been paying attention.',
  'No drama, no hunger, no regrets.',
  'Your mirror asked for more of these.',
  'Clean work. Nothing to add, nothing to take away.',
  'That is discipline with flavour.',
  'One good plate closer.',
];
const FITTING = [
  'Right on the mark. Exactly what you need.',
  'Look at you, eating like somebody with a plan.',
  'Spot on. Do that again tomorrow.',
  'Not too much, not too little. Goldilocks would be proud.',
  'A perfectly reasonable plate. Rare these days.',
  'Your body says thank you, and so does your afternoon.',
  'Boringly perfect. The best kind of perfect.',
  'That hits the spot, and the numbers too.',
  'Textbook. They should print this plate.',
  'Clean work. Nothing to add, nothing to take away.',
  'Enough fuel, no ballast.',
];
/** For whoever asked for it like this */
const BRUTAL = [
  'Do you imagine yourself getting married like this, fat and with that belly?',
  'That was a meal for two. Where is the other person?',
  'Your wedding suit called. It does not know you any more.',
  'Your belly says thank you. Nobody else does.',
  'You wanted to lose weight, not to collect it.',
  'Was that lunch or a farewell party for your waist?',
  'Keep eating like this and your belt files a complaint.',
  'Look down. If you cannot see your feet, this plate is why.',
  'The wedding photographer just ordered a wider lens.',
  'Your belly is now applying for its own chair.',
  'Congratulations, you ate tomorrow as well.',
  'The buttons on your shirt are saying goodbye to each other.',
  'You did not eat a meal, you moved in with it.',
  'Your target weight just moved to another country.',
  'That belly will arrive at the wedding five minutes before you.',
  'Was there a prize for finishing all of it? There was: it is on your hips.',
  'Even the chair is asking for a break.',
  'You are training for a contest nobody signed you up for.',
  'Every bite after the first half was pure belly.',
  'Your trousers have started to pray.',
  'Do you want to dance at your wedding, or roll?',
  'The scales have asked not to be woken tomorrow.',
  'You called it hunger. Your belly called it an investment.',
  'Remember why you started? This plate does not.',
  'That was not dinner, that was storage.',
];
/** For everybody else: honest about the plate, and nothing about the body */
const MUCH = [
  'That was more than this meal needed. Go lighter on the next one.',
  'A plate for two. The next one can be for one.',
  'Too much this time. A long walk would suit it.',
  'Generous. Maybe a bit too generous.',
  'Your plan just raised an eyebrow.',
  'The next meal can be a small one. This one was not.',
  'Tasty, surely. Just too much of it.',
  'One plate does not ruin a week. Two might try.',
  'That was the big one for today. Keep the others small.',
  'Seconds were optional.',
  'The fork won this round. You get the next one.',
  'A bit less next time, and you will not even miss it.',
];

/** The same words for the same meal, and others for the next one */
export function verdictOf({ is, meal, day, losing, brutal }: { is: Is; meal: MealName; day: string; losing: boolean; brutal: boolean }): string {
  const date = dayStart(day);
  const count = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const lines = is === 'little' ? LITTLE : is === 'good' ? (losing ? LOSING : FITTING) : brutal && losing ? BRUTAL : MUCH;
  const line = lines[(count * MEALS.length + MEALS.indexOf(meal)) % lines.length];
  // Said about the meal it is
  return line.replace(/\b(lunch|dinner)\b/, meal);
}
