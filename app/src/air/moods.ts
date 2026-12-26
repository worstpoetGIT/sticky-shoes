// Sentences that change all the time, for every sky and every temperature. All of them have to be true for the weather they stand
// under: they joke about it, but claim nothing the forecast does not say. Kind ones only, nobody is told off here.
import { whatToWear, whenToGo, type Advice } from './advice.ts';
import { outside } from './outside.ts';
import { isSnow, isStorm, type Forecast, type Moment } from './sky.ts';

export type Kind = 'rain' | 'shower' | 'snow' | 'storm' | 'fog' | 'cloud' | 'some' | 'sun' | 'night' | 'cloudy night' | 'wind';
export type Warmth = 'freezing' | 'cold' | 'cool' | 'mild' | 'warm' | 'hot';

export function kindOf({ code, dark, wind }: Moment): Kind {
  if (isStorm(code)) return 'storm';
  if (isSnow(code)) return 'snow';
  if (code >= 80 && code <= 82) return 'shower';
  if (code >= 51) return 'rain';
  if (code >= 45) return 'fog';
  if (wind >= 38) return 'wind';
  if (code >= 2) return dark ? 'cloudy night' : code === 2 ? 'some' : 'cloud';
  return dark ? 'night' : 'sun';
}
/** By what it feels like */
export function warmthOf({ feels, temperature }: Moment): Warmth {
  const felt = feels ?? temperature;
  return felt < 0 ? 'freezing' : felt < 8 ? 'cold' : felt < 15 ? 'cool' : felt < 22 ? 'mild' : felt < 28 ? 'warm' : 'hot';
}

/** `over: strong | soft`. Without `over` it is "better". With a star only for a dry day: nobody eats outside in a thunderstorm. */
const SKY: Record<Kind, string> = {
  rain: `
to jump into puddles, | you have the shoes for it
to let the sky do it, | your car needed a wash
to walk between the drops, | nobody has managed yet
to count drops, | you will lose
to listen to it | on the window
to call it | free hydration
to bring the umbrella | you always forget
to stay in | and blame the clouds
today: ducks are happy, | be more duck
note: your plants say | thank you
note: wet hair | is a hairstyle too`,
  shower: `
to wait ten minutes, | it cannot make up its mind
to go out and come back in | and out again
to take sunglasses and a hood, | both
to look for a rainbow, | this is the weather for it
to run between two showers, | like a pro
today: a bit of this, | a bit of that
today: the sky is | in two minds
note: it stops, | it starts, it stops
to pack for | three seasons
to trust nobody, | not even this app`,
  snow: `
to build someone | with a carrot nose
to walk where nobody has | walked yet
to listen, | snow makes everything quiet
to catch one | with your tongue
to leave footprints, | sticky ones
to throw the first one | and then run
today: the world got | a new coat of paint
note: small steps | are still steps
to walk like a penguin, | they rarely fall
to hold something hot | with both hands`,
  storm: `
to stay inside | and enjoy the show
to count the seconds | after the flash
to be on the sofa | when it bangs
to let the sky shout | and say nothing
to keep your run | for later
today: free fireworks, | watch from the window
note: tall trees are | bad friends today
to charge your phone | and your legs
to make tea | and look dramatic
to give the clouds | some space`,
  fog: `
to walk slowly | into the mystery
to wear something bright, | cars like that
to pretend you are | in an old film
today: the view is | buffering
today: low clouds, | high drama
to greet everyone, | you cannot see who it is
to go for a walk | inside a cloud
note: the horizon is | on a break
to take a photo, | nobody will know where`,
  cloud: `
to go out, | no sunglasses needed
to take photos, | the light is soft today
to look up | and find a dragon
to run now, | no sun in your eyes
today: fifty shades, | all of them grey
today: the sun is | working from home
to bring your own | sunshine
note: a grey sky makes | every jacket look good
to be the brightest thing | on the street
to do it anyway, | clouds do not mind`,
  some: `
to go outside, | sun and shade take turns
to take the sunny side | of the street
to chase the gap | between two clouds
today: the best | of both
to name that cloud, | it looks like a Kevin
to walk an extra round, | why not
to have your coffee | outside
note: sunglasses on, | sunglasses off
to sit on a bench | for five minutes`,
  sun: `
to be outside, | the rest can wait
to cancel something | and go for a walk
to take the long way | home
to say hello | to your shadow
to charge yourself, | not only your phone
today: the sun has | the whole stage
today: mostly blue, | no complaints
to eat lunch | on the grass
note: vitamin d is | on the house
to leave the car | and take the shoes
to walk until | the song ends`,
  night: `
to look up, | the stars are out
to walk once | around the block
to be quiet | for a minute
to find the big dipper | or make up your own
today: done. | the moon takes over
note: the sky is clear, | your head can be too
to put tomorrow's shoes | by the door
to breathe out | slowly
to go to bed | before the moon does`,
  'cloudy night': `
to go to bed early, | no stars to miss
to read | one more page
to dim the lights, | the sky already did
today: the stars are | behind the curtain
to call it | a day
to put tomorrow's shoes | by the door
to let the day | go
note: tomorrow is | a new forecast
to stretch a little | and then sleep`,
  wind: `
to run with it, | not against it
to hold on | to your hat
to fly something, | not your laundry
today: a free | new hairstyle
to walk against it, | that counts double
to lean a little | to one side
note: it is behind you | half of the way
to tie your laces | twice
to let it blow | the week away`,
};

const WARMTH: Record<Warmth, string> = {
  freezing: `
to wear all of it, | at once
to keep moving, | that is the heating
to breathe out | and be a dragon
to put the second pair | of socks on
to go straight | to the soup
note: your nose will | notice first
to hug someone, | for the warmth
to dance at the bus stop, | nobody judges`,
  cold: `
*to walk a bit faster, | you will be warm by the corner
to wear a hat, | your ears say please
to put your hands | in your pockets
to hold a hot cup | and look outside
*to start cold | and end warm
note: cold air, | clear head
to take the gloves, | just in case
to earn | a hot shower`,
  cool: `
*to run now, | your legs like this
to take a layer | you can take off
*to walk without | getting warm
note: this is | sweater weather
to take the jacket, | you will want it later
*today: not cold, | not warm, just right for walking
*to go far, | it is easy in this air
*to open the window | for ten minutes`,
  mild: `
*to leave the jacket | at home
*to do the long round, | it will not get much nicer
*to eat | outside
*to take the stairs | and the park
*today: exactly | right
*to walk somewhere | you never walk
*to go anywhere, | it all works today
note: your winter coat | has a day off
to wear | whatever you like
today: room temperature, | but everywhere`,
  warm: `
*to find the shade | and own it
to drink something | before you go
*to go early | or go late
*to get an ice cream | and walk it off
*to walk where | the trees are
note: water first, | then everything else
to wear something | light
today: short sleeves | are allowed
*to dip your feet | into something`,
  hot: `
to move slowly, | like a cat
to drink a glass now | and one later
*to stay in the shade | until the evening
to do nothing, | very well
note: the fridge is not | a room
*to swim | instead of run
to close the curtains | and pretend it is spring
to eat | watermelon`,
};

const BOTH: Partial<Record<`${Kind} ${Warmth}`, string>> = {
  'rain freezing': `to skate to work, | slowly
note: this may freeze, | watch your step`,
  'rain cold': `to make soup | and listen to the rain
to stay in | and binge watch
to go home | and change socks`,
  'rain warm': `to get wet | on purpose
to sing | in it`,
  'rain hot': `to stand in it | and say aah`,
  'snow freezing': `to stay | in the snow a little longer, it stays too`,
  'snow cold': `to hurry with the snowman, | he is sweating`,
  'sun freezing': `to go out, | it only looks warm
to wear sunglasses | and gloves`,
  'sun cold': `to stand in the sun | and close your eyes
note: warm light, | cold hands`,
  'sun mild': `to call it | a perfect day
to go now, | days like this are rare`,
  'sun hot': `to walk before breakfast | or after dinner
to wear a cap | and a smile
to fry an egg | on the pavement`,
  'cloud hot': `to thank the clouds, | they keep the worst off`,
  'cloud freezing': `to stay in bed | for five more minutes`,
  'night freezing': `to look at the stars | through the window`,
  'night warm': `to sleep with | the window open`,
  'night hot': `to turn the pillow, | the other side is cooler`,
  'wind freezing': `to stay | behind something`,
  'wind hot': `to call it | a hairdryer`,
  'storm hot': `to wait, | the air will be better after this`,
};

export function parse(text: string): Advice[] {
  return text.trim().split('\n').map((line) => {
    const [, over = 'better', strong, soft] = /^\*?(?:(today|note): )?(.*?) \| (.*)$/.exec(line.trim())!;
    return { over: over === 'note' ? 'by the way' : over, strong, soft };
  });
}

const shuffled = <T,>(list: T[], roll: () => number): T[] =>
  list.map((one) => [roll(), one] as const).sort((a, b) => a[0] - b[0]).map(([, one]) => one);

/** Sends someone out for a walk or a run, and does not only joke about it */
const sendsOut = ({ strong, soft }: Advice) => /\b(walk|run|walking)\b/.test(`${strong} ${soft}`) && !/later|penguin|drops|showers|instead|inside/.test(`${strong} ${soft}`);

/** All that fits this weather, in another order every time. What is useful comes first, and again after every third. */
export function sentences(forecast: Forecast, roll: () => number = Math.random): Advice[] {
  const now = forecast.hours[0];
  const [kind, warmth] = [kindOf(now), warmthOf(now)];
  const both = BOTH[`${kind} ${warmth}`];
  const special = both ? parse(both) : [];
  const dry = kind === 'cloud' || kind === 'some' || kind === 'sun';
  const felt = WARMTH[warmth].trim().split('\n').filter((line) => dry || !line.startsWith('*')).join('\n');
  // Nobody is sent for a run that is not a good one
  const good = (['walk', 'run'] as const).every((way) => outside(forecast, way).is === 'now');
  const fits = (one: Advice) => good || !sendsOut(one);
  const fun = [...special.filter(fits), ...shuffled([...parse(SKY[kind]), ...parse(felt)].filter(fits), roll)];
  const mixed = [...shuffled(fun.slice(0, special.length + 3), roll), ...fun.slice(special.length + 3)];
  const useful = [whenToGo(forecast, 'walk'), whenToGo(forecast, 'run'), whatToWear(forecast)];
  return mixed.flatMap((one, index) => (index % 3 === 0 ? [useful[(index / 3) % useful.length], one] : [one]));
}
