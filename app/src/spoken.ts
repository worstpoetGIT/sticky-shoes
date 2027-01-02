/** What iOS puts into a text field while it listens: a picture as wide as the field, and no word of anybody */
const LISTENING = /\uFFFC/g;
/** Only what was typed or said */
export const wordsIn = (text: string) => text.replace(LISTENING, '');
/** What the field is told to hold. While iOS listens its picture stays, or the listening would end. */
export const heldBy = (inside: string, value: string) => (wordsIn(inside) === value ? inside : value);
