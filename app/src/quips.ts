// The first and the last words of a stress report. Google writes new ones for every report, see lines.ts. These are for when it did not.
import { dayStart } from './calc.ts';

export type Mood = 'Relaxed' | 'Normal' | 'Medium' | 'High';
/** `title` stands above the numbers, `line` after them. No numbers in either: those are always our own. */
export type Quip = { title: string; line: string };

/** Two lists of different length for every kind, so that it takes months until the same two meet again. Gentle on hard days. */
const DAY: Record<Mood, { titles: string[]; lines: string[] }> = {
  Relaxed: {
    titles: ['Suspiciously calm today 😌', 'Were you even awake? 🛋️', 'Somebody found the off switch 🧘', 'Cool as a cucumber 🥒', 'Zen level: garden gnome 🗿', 'Nothing to see here 🍃', 'Your nerves took the day off 🏖️', 'Butter would not melt 🧈', 'Calm seas, no pirates ⛵', 'A cat would be jealous 🐈', 'Certified chill 🧊'],
    lines: ['Teach us your ways.', 'Do that again tomorrow.', 'Frame this day.', 'Whatever you did, bottle it.', 'The sofa is proud of you.', 'We checked twice. It is real.', 'Even your watch yawned.', 'Please do not change a thing.', 'Scientists would like a word.', 'Go on, brag a little.', 'Sleep will be a formality.', 'Your heart sends a thank-you card.', 'Peak human.'],
  },
  Normal: {
    titles: ['A perfectly reasonable human 👍', 'Medium rare, just right 🍳', 'Some spice, no fire 🌶️', 'Average, in the best way 📎', 'Life happened, you coped 🤝', 'A day with a pulse 🥁', 'Not bad, not a beach 🌤️', 'Ups, downs, all fine 🎢', 'Regular person detected 🔍', 'You kept the lid on 🍲', 'Business as usual 🗂️'],
    lines: ['Balance looks good on you.', 'Nothing a biscuit cannot fix.', 'We would give it a solid nod.', 'No headline today, and that is good news.', 'Tomorrow, same place?', 'The kettle deserves some credit.', 'You may now sit down.', 'Handled like a grown-up.', 'Your nerves say it was fine.', 'Textbook stuff.', 'Reward yourself with a boring evening.', 'Steady hands.', 'That is what weekdays are made of.'],
  },
  Medium: {
    titles: ['Well, that was a day 🫠', 'Somebody shook the bottle 🍾', 'The day had opinions 😤', 'A bit much, was it? 🥵', 'Your nerves worked overtime ⏰', 'Plot twists all day 📚', 'Busy bee, tired bee 🐝', 'The pan got warm 🍳', 'You earned that sofa 🛋️', 'Today needed a manual 🔧', 'Bumpy road, good driver 🚙'],
    lines: ['The sofa has been informed.', 'Tea first, everything else later.', 'You are allowed to do nothing now.', 'Tomorrow has some making up to do.', 'A slow walk works wonders.', 'Phone down, feet up.', 'It is over. Well done.', 'Breathe out longer than you breathe in.', 'An early night is a good plot.', 'The world can wait until breakfast.', 'Be nice to yourself tonight.', 'Some music, no news.', 'Nobody needs an answer before morning.'],
  },
  High: {
    titles: ['Your nerves filed a complaint 🌋', 'That was a lot 🫂', 'Red lights all day 🚨', 'Even your watch needs a hug 🤗', 'Steam came out of your ears ♨️', 'Today can go in the bin 🗑️', 'You survived this one 🛟', 'Big day, big feelings 🌊', 'The kettle is jealous ♨️', 'Enough for one day 🌙', 'Hero of a hard day 🦸'],
    lines: ['Shoes off, phone down, breathe.', 'You got through it. That counts.', 'Tonight only soft things.', 'Talk to somebody you like.', 'Nothing more has to happen today.', 'A warm shower and an early bed.', 'Tomorrow starts at zero.', 'Slow breaths, slow evening.', 'Leave the rest for later.', 'Be as kind to you as to a friend.', 'Lights low, volume low.', 'It is fine to say no tomorrow.', 'Rest is the plan now.'],
  },
};
const WEEK = {
  titles: ["Last week's drama, rated 🎬", 'The week in nerves 🎢', 'Seven days, one heart 🫀', 'Previously, in your life 📺', 'Your week, reviewed 🍿', 'The nerve report is in 🗞️', 'Last week called 📞'],
  lines: ['Same cast this week?', 'Roll the credits.', 'A new season starts today.', 'The critics are still arguing.', 'Your turn, Monday.', 'We would watch it again.', 'No sequel needed.', 'Good luck with episode one.'],
};
const MONTH = {
  titles: ['The director’s cut 🍿', 'A month of nerves 🗓️', 'The big one: your month 🎆', 'All the feelings, sorted 📦', 'Your month under the lamp 🔦'],
  lines: ['Nobody is surprised.', 'On to the next one.', 'A fresh page tomorrow.', 'Worth a frame, or a shredder.', 'You were there for all of it.', 'See you at the next premiere.', 'Thank you for wearing us.'],
};

export type Report = 'day' | 'week' | 'month';
/** The same for the same day, and another one on the next */
export function quipFor(report: Report, mood: Mood, day: string): Quip {
  const { titles, lines } = report === 'day' ? DAY[mood] : report === 'week' ? WEEK : MONTH;
  const date = dayStart(day);
  const count = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const at = report === 'day' ? count : report === 'week' ? Math.floor(count / 7) : date.getFullYear() * 12 + date.getMonth();
  return { title: titles[at % titles.length], line: lines[at % lines.length] };
}
