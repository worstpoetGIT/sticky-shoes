// How the two people of the icon move while the app opens: the walk, the shoe that sticks, and the bang. Sums only, for every
// moment on its own, so that the screen can ask as often as it likes. All lengths are those of the icon, 1024 wide.
import { PIECES } from './walkPieces.ts';

/** In milliseconds. The front shoe of the second person comes down for good, comes free, and the camera goes into the name. */
/** The first picture is the icon itself. */
export const START = 0;
export const STUCK = 1000;
export const BANG = (70 * 1000) / 24;
export const DIVES = 3860;
export const DARK = 4480;
export const DONE = 4740;
/** Free again he hops, and hurries after the first one: so long after the shoe came off, and so long for one round */
const HOP = 250;
const HURRY = 560;
/** One round, left and right: both walk in the same rhythm and at the same pace. As many pictures as there are of her legs. */
const ROUND = 1000;
const GROUND = 896;
/** How much further apart the two are than in the icon, so that he does not cover her arm */
const APART = 62;
/** From the icon to the walk her raised fist comes down and her wide coat swings in: so many drawings of their own */
const TURNS = 9;
/** And so far to the right, so that her arm in front has room on a phone */
const ROOM = 44;

type Point = { x: number; y: number };

const mix = (from: number, to: number, part: number) => {
  'worklet';
  return from + (to - from) * part;
};
const within = (value: number) => {
  'worklet';
  return Math.min(1, Math.max(0, value));
};
/** From 0 to 1 between two moments, slow at both ends */
const ease = (t: number, from: number, to: number) => {
  'worklet';
  const part = within((t - from) / (to - from));
  return part * part * part * (part * (part * 6 - 15) + 10);
};
/** There and back again */
const bump = (t: number, from: number, to: number) => {
  'worklet';
  const part = within((t - from) / (to - from));
  return Math.sin(Math.PI * part) ** 2;
};
/** Swings out after `from`, `wide` at first, and comes in softly */
const ring = (t: number, from: number, wide: number, beat: number, fades: number) => {
  'worklet';
  return t < from ? 0 : wide * within((t - from) / 60) * Math.exp(-(t - from) / fades) * Math.sin(((t - from) / beat) * 2 * Math.PI);
};
/** The larger one, without a corner where the other one takes over */
const more = (a: number, b: number, soft = 9) => {
  'worklet';
  return Math.max(a, b) + soft * Math.log(1 + Math.exp(-Math.abs(a - b) / soft));
};
const turned = ({ x, y }: Point, degrees: number): Point => {
  'worklet';
  const angle = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
};
const about = (point: Point, round: Point, degrees: number): Point => {
  'worklet';
  const off = turned({ x: point.x - round.x, y: point.y - round.y }, degrees);
  return { x: round.x + off.x, y: round.y + off.y };
};
const lean = (from: Point, to: Point) => {
  'worklet';
  return (Math.atan2(from.x - to.x, to.y - from.y) * 180) / Math.PI;
};
const far = (from: Point, to: Point) => {
  'worklet';
  return Math.hypot(to.x - from.x, to.y - from.y);
};
const between = (a: Point, b: Point, part: number): Point => {
  'worklet';
  return { x: mix(a.x, b.x, part), y: mix(a.y, b.y, part) };
};

// MARK: Legs

/**
 * The walk goes from drawing to drawing like in an animated film. The first is the icon itself: a heel comes down in front, and the
 * toes push off behind. Half a round later it is the same picture with the legs changed. In between the body sinks, and rises over
 * the leg it stands on. A foot: how much of the way to the pose behind, in tenths of a round.
 */
const FOOT = [0, 0, 0, 0.05, 0.4, 1, 1.12, 0.75, 0.2, -0.17];
/** In parts of half a round, from one heel to the next: the hip down (+) and up, the back, the head, and the weight */
const RISE = [0, -8, -18, -22, -16, -5];
const BACK = [0, -2.6, -3, -0.6, 2, 1.6];
const HEAD = [0, 2, 4, 2.4, -1.6, -2.4];
const WEIGHT = [0, 0.014, 0.01, -0.006, -0.014, -0.008];
/** In parts of a whole round: the arm goes from in front, as in the icon, to behind, with the elbow after it, and so do the shoulders */
const ARM = [0, -5, -24, -47, -56, -50, -28, -6];
const ELBOW = [0, 0, -12, -32, -44, -40, -20, -1];
const TWIST = [0, 2, 9, 17, 20, 17, 9, 2];
/** A round line through them, without a corner anywhere */
const along = (row: number[], phase: number) => {
  'worklet';
  const long = row.length;
  const at = (((phase % 1) + 1) % 1) * long;
  const one = Math.floor(at) % long;
  const part = at - Math.floor(at);
  const [a, b, c, d] = [row[(one + long - 1) % long], row[one], row[(one + 1) % long], row[(one + 2) % long]];
  return b + 0.5 * part * (c - a + part * (2 * a - 5 * b + 4 * c - d + part * (3 * (b - c) + d - a)));
};

type Leg = { hip: Point; knee: Point; ankle: Point; /** How the shoe is drawn */ foot: number };
/** Measured on the icon */
export const LEGS: Record<'aFront' | 'aBack' | 'bFront' | 'bBack', Leg> = {
  aFront: { hip: { x: 400, y: 590 }, knee: { x: 345, y: 690 }, ankle: { x: 300, y: 786 }, foot: 0 },
  aBack: { hip: { x: 430, y: 590 }, knee: { x: 485, y: 690 }, ankle: { x: 556, y: 779 }, foot: -69 },
  bFront: { hip: { x: 632, y: 575 }, knee: { x: 566, y: 700 }, ankle: { x: 524, y: 828 }, foot: 0 },
  bBack: { hip: { x: 650, y: 575 }, knee: { x: 664, y: 690 }, ankle: { x: 780, y: 768 }, foot: -64 },
};
/** A leg, and the angle of its shoe */
type Stand = { hip: Point; knee: Point; ankle: Point; foot: number };
type Bent = { thigh: number; shin: number; foot: number };

const placed = (leg: Leg, hip: Point, { thigh, shin, foot }: Bent, long = 1): Stand => {
  'worklet';
  const down = turned({ x: 0, y: far(leg.hip, leg.knee) * long }, thigh);
  const knee = { x: hip.x + down.x, y: hip.y + down.y };
  const on = turned({ x: 0, y: far(leg.knee, leg.ankle) * long }, shin);
  return { hip, knee, ankle: { x: knee.x + on.x, y: knee.y + on.y }, foot };
};
/** The leg between a hip and a shoe that stays where it is: bent when there is room, longer than it is when there is not */
const pulled = (leg: Leg, hip: Point, ankle: Point, foot: number, firm = 0.86): Stand => {
  'worklet';
  const [one, two] = [far(leg.hip, leg.knee), far(leg.knee, leg.ankle)];
  const way = far(hip, ankle);
  // Never quite straight, but longer instead, so that the knee does not snap
  const [most, spare] = [(one + two) * firm, (one + two) * (0.995 - firm)];
  const long = way <= most ? 1 : way / (most + spare * (1 - Math.exp(-(way - most) / spare)));
  const [a, b] = [one * long, two * long];
  const straight = lean(hip, ankle);
  const bend = (Math.acos(within((a * a + way * way - b * b) / (2 * a * way))) * 180) / Math.PI;
  const below = (Math.acos(within((b * b + way * way - a * a) / (2 * b * way))) * 180) / Math.PI;
  return placed(leg, hip, { thigh: straight + bend, shin: straight - below, foot }, long);
};
const both = (a: Stand, b: Stand, part: number): Stand => {
  'worklet';
  return { hip: between(a.hip, b.hip, part), knee: between(a.knee, b.knee, part), ankle: between(a.ankle, b.ankle, part), foot: mix(a.foot, b.foot, part) };
};

/** A shoe through one round: on the ground from the pose in front to the pose behind, and through the air back again */
const stepOf = (ahead: Leg, back: Leg, phase: number) => {
  'worklet';
  const at = ((phase % 1) + 1) % 1;
  const [from, to] = [ahead.ankle, back.ankle];
  const foot = along(FOOT, at) * back.foot;
  const hip = between(ahead.hip, back.hip, (1 - Math.cos(2 * Math.PI * at)) / 2);
  if (at < 0.5) return { hip, foot, ankle: { x: mix(from.x, to.x, at * 2), y: mix(from.y, to.y, at * 2) - 12 * bump(at, 0.28, 0.5) } };
  const part = at * 2 - 1;
  // Swings on a little behind, then forward and past, and meets the ground with its speed
  const [two, three] = [part * part, part * part * part];
  const long = to.x - from.x;
  const x = (2 * three - 3 * two + 1) * to.x + (three - 2 * two + part) * long + (3 * two - 2 * three) * from.x + (three - two) * long;
  return { hip, foot, ankle: { x, y: mix(to.y, from.y, part) - 36 * Math.sin(Math.PI * part ** 0.8) ** 2 } };
};
export const riseAt = (phase: number) => {
  'worklet';
  return along(RISE, phase * 2);
};
/** Both legs of somebody whose hip is `off` from where it is in the icon. Each stays itself: the one in front now is behind at the next step. */
export const legsAt = (ahead: Leg, back: Leg, phase: number, off: Point, tilt: number, hip: Point, ground: Point) => {
  'worklet';
  const stand = (leg: Leg, own: number) => {
    'worklet';
    const at = ((own % 1) + 1) % 1;
    const step = stepOf(ahead, back, own);
    const turnedHip = about(step.hip, hip, tilt);
    const bent = pulled(leg, { x: turnedHip.x + off.x, y: turnedHip.y + off.y }, { x: step.ankle.x + ground.x, y: step.ankle.y + ground.y }, step.foot, 0.985);
    // In the two poses of the icon the knee is where it was drawn, and a moment before and after nearly there
    const behind = at > 0.25 && at < 0.75;
    const away = behind ? Math.abs(at - 0.5) : Math.min(at, 1 - at);
    const { knee } = behind ? back : ahead;
    return { ...bent, knee: between(bent.knee, { x: knee.x + (off.x + ground.x) / 2, y: knee.y + (off.y + ground.y) / 2 }, 1 - ease(away, 0, 0.09)) };
  };
  return { front: stand(ahead, phase), back: stand(back, phase + 0.5) };
};
/** How far one round goes: from the pose in front to the pose behind, twice */
const PACE = 2 * (LEGS.bBack.ankle.x - LEGS.bFront.ankle.x);

// MARK: Bodies

/** What a body does, in degrees and lengths. Nothing of it: as in the icon. */
type Body = {
  /** Of the hip */
  x: number;
  y: number;
  /** The hip turns, the back bends on from there, the shoulders go forward and back, and everything gives way under the weight */
  tilt: number;
  bend: number;
  twist: number;
  squash: number;
  nod: number;
  /** The arm from the shoulder, and from the elbow on */
  arm: number;
  elbow: number;
  farArm: number;
  farElbow: number;
  /** Her arms, the near and the far one: 0 is far behind her, 1 in front */
  near: number;
  far: number;
  /** The coat, at the thigh in front and at the one behind */
  hemFront: number;
  hemBack: number;
  /** Hair or hood, and the backpack: always a little late */
  loose: number;
  pack: number;
  packTurn: number;
};
type Build = { hip: Point; chest: number; neck: Point; hem: number; left: number; right: number; shoulder: Point; elbow: Point; loose: Point };
const BUILDS: Record<'a' | 'b', Build> = {
  a: { hip: { x: 415, y: 590 }, chest: 300, neck: { x: 350, y: 212 }, hem: 590, left: 254, right: 530, shoulder: { x: 380, y: 262 }, elbow: { x: 268, y: 388 }, loose: { x: 372, y: 190 } },
  b: { hip: { x: 640, y: 575 }, chest: 300, neck: { x: 640, y: 214 }, hem: 575, left: 540, right: 768, shoulder: { x: 684, y: 312 }, elbow: { x: 628, y: 440 }, loose: { x: 692, y: 226 } },
};
const PACK: Point = { x: 742, y: 300 };
/**
 * Her arms: one drawing for each of the pictures of a round, from far behind her (0) to in front with the elbow bent (12) and back. The
 * near one swings over the jacket, the far one behind it, where the body hides it on its way. `x`, `y`: her shoulder, behind and in front.
 */
const SWINGS = 24;
const NEAR = { back: { x: 454, y: 304 }, front: { x: 429, y: 306 } };
/** Her near shoulder in the icon, where the sleeve is wide */
const RAISED: Point = { x: 400, y: 292 };
const FAR = { back: { x: 430, y: 306 }, front: { x: 404, y: 306 } };
/** Where the shoulder is on the sheet of a drawing */
const JOINT: Point = { x: 260, y: 190 };
/** Her legs: one drawing for each of the pictures of a round, and where the hip is on its sheet. Both legs have the same ones, half a round apart. */
const STRIDES = 24;
const HIP: Point = { x: 290, y: 90 };

/** How walking moves a body, from the pose of the icon on. `much`: 0 is not at all. */
const swings = (phase: number, thighs: [number, number], drawn: [number, number], much: number): Omit<Body, 'x' | 'tilt'> => {
  'worklet';
  const half = phase * 2;
  const late = (times: number, wait: number) => {
    'worklet';
    return (Math.cos(2 * Math.PI * (times * phase - wait)) - Math.cos(2 * Math.PI * wait)) * much;
  };
  return {
    y: along(RISE, half) * much,
    bend: along(BACK, half) * much,
    twist: along(TWIST, phase) * much,
    squash: along(WEIGHT, half) * much,
    nod: along(HEAD, half) * much,
    arm: along(ARM, phase) * much,
    elbow: along(ELBOW, phase) * much,
    near: 0,
    far: 0,
    farArm: along(ARM, phase + 0.5) * much - 56 * (1 - much),
    farElbow: along(ELBOW, phase + 0.5) * much - 44 * (1 - much),
    // The coat hangs on the thighs
    hemFront: -(Math.max(...thighs) - drawn[0]) * 0.4 * much,
    hemBack: -(Math.min(...thighs) - drawn[1]) * 0.4 * much,
    loose: 7 * late(2, 0.32) + 3 * late(1, 0.2),
    pack: 7 * late(2, 0.3),
    packTurn: 2 * late(2, 0.42),
  };
};
const thighOf = ({ hip, knee }: Stand) => {
  'worklet';
  return lean(hip, knee);
};

/** Everything of one moment */
export function walkAt(t: number) {
  'worklet';
  // How far everybody has come. The eye goes with the second one, stops with that one, and puts what matters in the middle.
  const speed = PACE / ROUND;
  const since = Math.max(0, t - STUCK);
  const slows = (long: number) => {
    'worklet';
    return since < long ? since - (since * since) / (2 * long) : long / 2;
  };
  const eye = ROOM * ease(t, 0, 800) * (1 - ease(t, STUCK, STUCK + 900)) + speed * (Math.min(t, STUCK) + slows(620)) - 150 * ease(t, STUCK + 60, STUCK + 1000) + 175 * ease(t, 2370, BANG + 260);

  // The first person walks on and on, and out of the picture
  const aPhase = t / ROUND;
  const aGone = { x: eye - (PACE / ROUND) * t - APART * ease(t, 0, 950), y: 0 };
  const aRise = along(RISE, aPhase * 2);
  const aLegs = legsAt(LEGS.aFront, LEGS.aBack, aPhase + 0.5, { x: aGone.x, y: aRise }, 0, BUILDS.a.hip, aGone);
  const aWalks = swings(aPhase, [thighOf(aLegs.front), thighOf(aLegs.back)], [28.8, -36.9], 1);
  // Her arms swing like pendulums from the shoulder, each against the leg of its side and against the other one: in the icon the near
  // arm is in front and the near leg behind, and half a round later it is the other way round.
  const beat = -Math.cos(2 * Math.PI * aPhase);
  const a: Body = {
    x: aGone.x, tilt: 0, ...aWalks,
    twist: aWalks.twist * 0.3,
    near: (1 - beat) / 2, far: (1 + beat) / 2,
  };

  // The second one: walks, is held, looks, pulls twice, and is free. Before every pull the body gathers itself.
  const caught = ease(t, STUCK + 180, STUCK + 460);
  const yank = bump(t, STUCK + 70, STUCK + 620);
  const back = bump(t, STUCK + 400, STUCK + 900);
  const looks = ease(t, 1490, 1790) * (1 - ease(t, BANG - 40, BANG + 120));
  const gathers = bump(t, 1660, 2040) * 0.8 + bump(t, 2210, 2600);
  const one = bump(t, 1920, 2350);
  const two = ease(t, 2410, BANG - 70) * (1 - ease(t, BANG - 30, BANG + 220));
  const won = ease(t, 2410, BANG - 90) * 176 + ease(t, BANG - 10, BANG + 300) * 26;
  const shake = t > 2480 && t < BANG ? Math.sin(t / 13) * 3 * ease(t, 2480, BANG - 60) * (1 - ease(t, BANG - 30, BANG)) : 0;
  const flies = bump(t, BANG - 20, BANG + 520);
  const free = ease(t, BANG - 20, BANG + 190);
  const landed = ease(t, BANG + 100, BANG + HOP);
  const hop = bump(t, BANG - 30, BANG + HOP) * 70;

  // Free, he walks on from the pose of the icon again, with the shoe behind where he stood
  const goes = Math.max(0, t - BANG - HOP) / HURRY;
  const from = 524 + eye - speed * STUCK - 146 - LEGS.bBack.ankle.x;
  const bPhase = t < BANG ? t / ROUND : goes;
  const walking = 1 - caught + landed;
  const on = speed * (Math.min(t, STUCK) + slows(470)) + 44 * ease(t, STUCK + 380, STUCK + 800) + ring(t, STUCK + 430, 13, 330, 170);
  const world = { x: t < BANG ? eye - speed * t : from - PACE * goes, y: 0 };
  const bLegs = legsAt(LEGS.bFront, LEGS.bBack, bPhase, { x: t < BANG ? eye - on : world.x, y: along(RISE, bPhase * 2) * walking }, 0, BUILDS.b.hip, world);
  const walks = swings(bPhase, [thighOf(bLegs.front), thighOf(bLegs.back)], [27.8, -7], walking);
  const b: Body = {
    x: mix(eye - on - one * 74 - won + shake, world.x, landed),
    y: walks.y + (caught - landed) * 14 + gathers * 30 - one * 44 - two * 62 - hop,
    tilt: -4 * yank - 4 * one - 7 * two + 3 * flies,
    bend: walks.bend - 13 * yank + 5 * back - 7 * looks - 6 * gathers - 5 * one - 10 * two + 11 * flies + shake * 0.3,
    twist: walks.twist * 0.3 - 12 * yank + 6 * back + 8 * gathers - 12 * two + 8 * flies,
    squash: walks.squash + 0.035 * gathers - 0.03 * (one + two) + 0.03 * bump(t, BANG + 330, BANG + 600),
    nod: walks.nod + 9 * yank - 12 * bump(t, STUCK + 220, STUCK + 640) - 17 * looks - 4 * (one + two) + 12 * flies,
    arm: walks.arm * 0.18 + 46 * yank - 40 * back - 22 * looks - 9 * gathers + 20 * one + 26 * two + 34 * flies + ring(t, 1500, 3, 700, 500),
    near: 0,
    far: 0,
    farArm: walks.farArm * 0.75 + 20 * yank - 12 * back,
    farElbow: walks.farElbow + 20 * yank,
    elbow: walks.elbow * 0.1 + 30 * yank - 16 * back - 26 * looks + 14 * one + 18 * two + 26 * flies,
    hemFront: walks.hemFront - 16 * yank + 7 * back - 12 * one - 16 * two - 20 * flies,
    hemBack: walks.hemBack + 8 * yank + 10 * two + ring(t, BANG + 40, 14, 420, 260),
    loose: walks.loose + ring(t, STUCK + 200, 15, 480, 330) + ring(t, BANG, -20, 420, 280),
    pack: walks.pack + ring(t, STUCK + 260, -13, 360, 260) + ring(t, BANG + 60, -20, 380, 240) + 5 * gathers,
    packTurn: walks.packTurn + ring(t, STUCK + 220, 6, 430, 300) + ring(t, BANG + 30, -8, 400, 260),
  };
  const waist = { x: 640 + b.x, y: 575 + b.y };
  const hipOf = (leg: Leg) => {
    'worklet';
    const off = turned({ x: leg.hip.x - 640, y: leg.hip.y - 575 }, b.tilt);
    return { x: waist.x + off.x, y: waist.y + off.y };
  };

  // The shoe that sticks: where it comes down it stays, and only its heel gives a little
  const [front, behind] = [hipOf(LEGS.bFront), hipOf(LEGS.bBack)];
  const spot = { x: 524 + eye - speed * STUCK, y: 828 };
  const lift = one * 20 + two * 46;
  const held = pulled(LEGS.bFront, front, { x: spot.x - two * 6, y: spot.y - lift }, -one * 15 - two * 24 - 9 * bump(t, STUCK + 200, STUCK + 760));
  // Free: the knee flies up, and the shoe comes down in front
  const kicks = placed(LEGS.bFront, front, { thigh: 78, shin: -20, foot: 24 });
  const bFront = t < STUCK ? bLegs.front : both(both(held, kicks, free), bLegs.front, landed);
  const step = stepOf(LEGS.bFront, LEGS.bBack, bPhase + 0.5).ankle;
  const comes = { x: step.x + eye - on, y: step.y };
  // The other one makes a short step, stands there and carries everything
  const stand = pulled(LEGS.bBack, behind, { x: spot.x - 146, y: 828 - hop * 0.55 }, -hop * 0.35);
  const standing = t < STUCK ? bLegs.back : both(pulled(LEGS.bBack, behind, { x: comes.x, y: comes.y }, stepOf(LEGS.bFront, LEGS.bBack, bPhase + 0.5).foot, 0.95), stand, ease(t, STUCK + 170, STUCK + 430));
  const bBack = both(standing, bLegs.back, landed);

  return {
    a,
    b,
    aBack: aLegs.back,
    aFront: aLegs.front,
    bBack,
    bFront,
    /** Hangs from the hand behind, which swings against the other one */
    basket: {
      x: b.x + (along(ARM, bPhase + 0.5) + 56) * -0.45 * walking - b.twist * 0.4,
      y: b.y - Math.sin((Math.PI * (along(ARM, bPhase + 0.5) + 56)) / 56) * -3 * walking,
      turn: 9 * Math.sin(2 * Math.PI * (bPhase - 0.02)) * walking + ring(t, STUCK + 330, 22, 520, 420) + ring(t, BANG, -30, 460, 300),
    },
    /** The chewing gum on the ground, and how far it is pulled up */
    gum: { x: spot.x - 46, y: GROUND + 2, pull: lift * (1 - ease(t, BANG - 20, BANG + 90)), sole: spot.x },
  };
}

/**
 * The name: the shoe pulls it out of the gum. Every letter is stretched long and thin first, snaps back, and wobbles until it stands.
 * `own`: which letter, from the left.
 */
export function letterAt(t: number, own: number) {
  'worklet';
  const at = (t - BANG - 20 - own * 24) / 1000;
  if (at <= 0) return { high: 0, wide: 1, skew: 0 };
  const high = 1 - Math.exp(-at / 0.17) * Math.cos((2 * Math.PI * at) / 0.36) + 0.55 * bump(at, 0.02, 0.34);
  return { high: Math.max(0, high), wide: Math.min(1.25, 1 / Math.sqrt(Math.max(0.3, high))), skew: 0.3 * Math.exp(-at / 0.19) * Math.sin((2 * Math.PI * at) / 0.42) };
}

/** The camera: from the two of them, `near` 0, slowly to the shoe and the gum, `near` 1. `x`, `y`: what it looks at, in the icon. */
export function cameraAt(t: number) {
  'worklet';
  const { gum } = walkAt(t);
  return { near: ease(t, 1640, BANG - 20), x: gum.sole - 14, y: GROUND };
}
/** Into the name: how many times as large everything gets, and how much of the app is there */
export function diveAt(t: number) {
  'worklet';
  const part = within((t - DIVES) / (DARK - DIVES));
  // The same number of times larger in every moment feels like an even speed. It begins softly.
  const into = part * part * (1.6 - 0.6 * part);
  return { into, times: Math.exp(into * Math.log(44)), app: ease(t, DARK, DONE) };
}

// MARK: The mesh. Everything is one picture on many triangles, so that the graphics chip draws a moment in one go.

type Art = keyof typeof PIECES;
/** The arm behind the body is the same drawing as the one in front of it, and the marks are strokes of the icon */
const AGAIN = { bFar: 'bArm', mark: 'dash', aShoeToo: 'aShoeFront' } as const;
type Name = Art | keyof typeof AGAIN | `far${number}` | `pace${number}`;
const artOf = (name: Name): Art => {
  'worklet';
  if (name.startsWith('far')) return `swing${name.slice(3)}` as Art;
  if (name.startsWith('pace')) return `stride${name.slice(4)}` as Art;
  return name in AGAIN ? AGAIN[name as keyof typeof AGAIN] : (name as Art);
};
/** Where a leg is cut across, from the hip (0) to the ankle (1): it bends in between like cloth, without a hinge */
const ROWS = Array.from({ length: 17 }, (_, index) => -0.32 + index * 0.0975);
/** Half as wide as a leg is, with some room */
const WIDE: Record<keyof typeof LEGS, number> = { aFront: 104, aBack: 98, bFront: 76, bBack: 80 };

/** How far a leg bends out, in parts of its length: hers are straight in wide trousers, his have knees */
const BENDS: Record<keyof typeof LEGS, number> = { aFront: 0.07, aBack: 0.07, bFront: 0.3, bBack: 0.3 };
type Limb = Pick<Stand, 'hip' | 'knee' | 'ankle'>;
const bowOf = ({ hip, knee, ankle }: Limb, most: number) => {
  'worklet';
  const [x, y] = [ankle.x - hip.x, ankle.y - hip.y];
  const chord = Math.hypot(x, y) || 1;
  const out = (1.25 * ((knee.x - hip.x) * y - (knee.y - hip.y) * x)) / chord / chord;
  // Up to its limit softly
  const bow = most * Math.tanh(out / most);
  return { x: x / chord, y: y / chord, chord, bow: bow * chord, long: chord * (1 + (2 / 3) * bow * bow) };
};
/** How long the cloth is that is drawn */
const CLOTH = Object.fromEntries((Object.keys(LEGS) as (keyof typeof LEGS)[]).map((name) => [name, bowOf(LEGS[name], BENDS[name]).long])) as Record<keyof typeof LEGS, number>;
/**
 * Two points across a leg, `at` between its hip (0) and its ankle (1). The cloth does not get shorter when the foot comes up: it hangs
 * over the shoe. Only what is pulled gets longer.
 */
const across = (name: keyof typeof LEGS, limb: Limb, at: number): [Point, Point] => {
  'worklet';
  const { x, y, chord, bow, long } = bowOf(limb, BENDS[name]);
  const own = at * Math.max(1, CLOTH[name] / long);
  const on = within(own);
  const beyond = own - on;
  const { hip, ankle } = limb;
  const pull = { x: (hip.x + ankle.x) / 2 + y * bow, y: (hip.y + ankle.y) / 2 - x * bow };
  const way = { x: 2 * (1 - on) * (pull.x - hip.x) + 2 * on * (ankle.x - pull.x), y: 2 * (1 - on) * (pull.y - hip.y) + 2 * on * (ankle.y - pull.y) };
  const middle = {
    x: (1 - on) * (1 - on) * hip.x + 2 * on * (1 - on) * pull.x + on * on * ankle.x + way.x * beyond,
    y: (1 - on) * (1 - on) * hip.y + 2 * on * (1 - on) * pull.y + on * on * ankle.y + way.y * beyond,
  };
  const size = WIDE[name] / (Math.hypot(way.x, way.y) || chord);
  const side = { x: way.y * size, y: -way.x * size };
  return [{ x: middle.x - side.x, y: middle.y - side.y }, { x: middle.x + side.x, y: middle.y + side.y }];
};

/** How much each point of a body follows what the body does */
type Follows = Point & { bend: number; hem: number; side: number; head: number; loose: number; pack: number; arm: number; elbow: number };
const soft = (value: number) => within(value) ** 2 * (3 - 2 * within(value));
const NET = 9;
const netOf = (name: Name, who: 'a' | 'b'): Follows[] => {
  const { x: left, y: top, wide, high } = PIECES[artOf(name)];
  const { hip, chest, neck, hem, left: from, right: to, shoulder, elbow } = BUILDS[who];
  const arm = name === 'bArm' || name === 'bFar';
  return Array.from({ length: NET * NET }, (_, index) => {
    const [x, y] = [left + (wide * (index % NET)) / (NET - 1), top + (high * Math.floor(index / NET)) / (NET - 1)];
    return {
      x, y,
      bend: soft((hip.y - y) / (hip.y - chest)),
      hem: within((y - chest - 40) / (hem - chest - 40)) ** 2,
      side: within((x - from) / (to - from)),
      head: name === 'bHead' ? 1 : who === 'a' ? soft((neck.y + 16 - y) / 34) * soft((404 - x) / 30) : 0,
      loose: name === 'bHead' ? 0 : who === 'a' ? soft((x - 378) / 100) * soft((262 - y) / 50) : soft((x - 684) / 80) * soft((292 - y) / 46),
      pack: who === 'b' && !arm && name !== 'bHead' ? soft((x - 712) / 40) * soft((y - 282) / 36) * soft((530 - y) / 40) : 0,
      arm: arm ? soft((far({ x, y }, shoulder) - (who === 'a' ? 4 : 16)) / (who === 'a' ? 60 : 90)) : 0,
      elbow: arm ? soft((shoulder.x - 40 - x) / 90) * soft((elbow.x + 40 - x - (y - elbow.y) * 0.35) / 120) : 0,
    };
  });
};
const TURN = Array.from({ length: TURNS }, (_, index) => index + 1);
const COATS = Object.fromEntries(TURN.map((index) => [`coat${index}`, netOf(`coat${index}` as Name, 'a')])) as Record<Extract<Art, `coat${number}`>, Follows[]>;
const NETS = { aJacket: netOf('aJacket', 'a'), aHead: netOf('aHead', 'a'), ...COATS, bCoat: netOf('bCoat', 'b'), bArm: netOf('bArm', 'b'), bHead: netOf('bHead', 'b'), bFar: netOf('bFar', 'b') };
type Net = keyof typeof NETS;

/** Where a point of a body goes */
const follow = (at: Follows, build: Build, body: Body, far = false): Point => {
  'worklet';
  const { hip, neck, shoulder, elbow, loose } = build;
  let point: Point = { x: at.x, y: at.y };
  if (at.elbow > 0) point = about(point, elbow, (far ? body.farElbow : body.elbow) * at.elbow);
  if (at.arm > 0) point = about(point, shoulder, (far ? body.farArm : body.arm) * at.arm);
  if (at.loose > 0) point = about(point, loose, body.loose * at.loose);
  if (at.pack > 0) {
    point = about(point, PACK, body.packTurn * at.pack);
    point.y += body.pack * at.pack;
  }
  if (at.head > 0) point = about(point, neck, body.nod * at.head);
  const sway = mix(body.hemFront, body.hemBack, at.side) * at.hem;
  point.x += sway + (far ? body.twist : -body.twist) * at.bend + (far ? 14 : 0);
  point.y = hip.y + (point.y - hip.y) * (1 - body.squash) - Math.abs(sway) * 0.16;
  // The back bends from the hip on, more and more
  point = about(point, hip, body.tilt + body.bend * at.bend);
  return { x: point.x + body.x, y: point.y + body.y };
};

const boxOf = (name: Name): Point[] => {
  'worklet';
  const { x, y, wide, high } = PIECES[artOf(name)];
  return [{ x, y }, { x: x + wide, y }, { x, y: y + high }, { x: x + wide, y: y + high }];
};
const STRANDS = [-62, -34, -6, 22];

const STEPS = Array.from({ length: STRIDES }, (_, index) => index);
const [STRIDE, OTHER] = [STEPS.map((index) => `stride${index}` as Name), STEPS.map((index) => `pace${index}` as Name)];
const ALL = Array.from({ length: SWINGS }, (_, index) => index);
const [NEARS, FARS] = [ALL.map((index) => `swing${index}` as Name), ALL.map((index) => `far${index}` as Name)];
/** What lies further back comes first */
export const ORDER: Name[] = ['aShoeToo', ...OTHER, ...TURN.map((index) => `ahead${index}` as Name), 'aShoeFront', ...STRIDE, ...TURN.map((index) => `behind${index}` as Name), ...FARS, 'aJacket', ...TURN.map((index) => `coat${index}` as Name), ...NEARS, ...TURN.map((index) => `lift${index}` as Name), 'aHead', 'gum', 'bBasket', 'bShoeBack', 'bBack', 'bHead', 'strand', 'strand', 'strand', 'strand', 'bShoeFront', 'bFront', 'bCoat', 'bArm', 'mark', 'mark', 'mark', 'mark', 'mark', 'mark'];
const isLeg = (name: Name): name is Name & keyof typeof LEGS => {
  'worklet';
  return name in LEGS;
};
const isNet = (name: Name): name is Net => {
  'worklet';
  return name in NETS;
};
/** Where the points are on the picture. A leg is a ladder of points, a body a net, and everything else has four corners. */
export const TEXTURE: Point[] = ORDER.flatMap((name) => {
  const { x, y, left, top, fine } = PIECES[artOf(name)];
  const points: Point[] = isLeg(name) ? ROWS.flatMap((row) => across(name, LEGS[name], row)) : isNet(name) ? NETS[name] : boxOf(name);
  return points.map((point) => ({ x: (point.x - x) * fine + left, y: (point.y - y) * fine + top }));
});
/** Which three points make a triangle */
export const TRIANGLES: number[] = (() => {
  let first = 0;
  return ORDER.flatMap((name) => {
    const [wide, high] = isLeg(name) ? [2, ROWS.length] : isNet(name) ? [NET, NET] : [2, 2];
    const all: number[] = [];
    for (let row = 0; row < high - 1; row++)
      for (let column = 0; column < wide - 1; column++) {
        const one = first + row * wide + column;
        all.push(one, one + 1, one + wide, one + 1, one + wide + 1, one + wide);
      }
    first += wide * high;
    return all;
  });
})();

/** So many drawings a second, as in a film in the cinema. The camera does not wait for them. */
const DRAWN = 1000 / 24;
/** No two drawings have the very same line */
const LIVES = 0.5;
export const drawnAt = (t: number) => {
  'worklet';
  // The bang is a drawing of its own
  return t < BANG ? BANG - Math.ceil((BANG - t) / DRAWN - 1e-6) * DRAWN : BANG + Math.floor((t - BANG) / DRAWN + 1e-6) * DRAWN;
};
/** Where the points are at a moment, in the lengths of the icon */
export function meshAt(t: number): Point[] {
  'worklet';
  const now = walkAt(t);
  // Which of the drawings between the icon and the walk it is. After the last one she has her jacket and swings her arms.
  const turn = Math.max(1, Math.round((t - START) / DRAWN));
  const out: Point[] = [];
  let [strand, mark] = [0, 0];
  for (const name of ORDER) {
    if (isLeg(name)) for (const row of ROWS) out.push(...across(name, now[name], row));
    else if (isNet(name)) {
      const coat = name.startsWith('coat');
      const who = coat ? 'a' : (name[0] as 'a' | 'b');
      const there = coat ? turn === Number(name.slice(4)) : name !== 'aJacket' || turn > TURNS;
      if (!there) for (const _ of NETS[name]) out.push({ x: 0, y: 0 });
      else for (const point of NETS[name]) out.push(follow(point, BUILDS[who], now[who], name === 'bFar'));
    } else if (name === 'gum') {
      const { x, y } = now.gum;
      out.push({ x: x - 88, y: y - 17 }, { x: x + 88, y: y - 17 }, { x: x - 88, y: y + 17 }, { x: x + 88, y: y + 17 });
    } else if (name === 'strand') {
      const { x, y, pull, sole } = now.gum;
      const at = STRANDS[strand++];
      // Thinner the longer it gets, and gone when nothing pulls
      const wide = pull > 0.01 ? Math.min(pull, 12 - pull * 0.14) : 0;
      out.push({ x: sole + at - wide, y: y - pull - 10 }, { x: sole + at + wide, y: y - pull - 10 }, { x: x + at * 0.9 + 12 - wide, y: y + 2 }, { x: x + at * 0.9 + 12 + wide, y: y + 2 });
    } else if (name === 'mark') {
      // Three around the shoe when it sticks, and three over the head when it dawns
      const [own, head] = [mark % 3, mark++ > 2];
      const from = head ? 1500 : STUCK + 90;
      const part = within((t - from) / 330);
      const [length, wide] = [58 * Math.sin(Math.PI * part) ** 0.7, part > 0 && part < 1 ? 13 : 0];
      const angle = head ? -34 + own * 34 : -62 + own * 26;
      const middle = head ? follow({ ...NETS.bHead[4], x: 636, y: 128 }, BUILDS.b, now.b) : { x: now.gum.sole - 84, y: GROUND - 6 };
      const away = (head ? 26 : 34) + 62 * part ** 0.5;
      for (const [x, y] of [[-wide, -length], [wide, -length], [-wide, 0], [wide, 0]]) {
        const point = turned({ x, y: y - away }, angle);
        out.push({ x: middle.x + point.x, y: middle.y + point.y });
      }
    } else if (name.startsWith('stride') || name.startsWith('pace') || name.startsWith('ahead') || name.startsWith('behind')) {
      const [ahead, behind] = [name.startsWith('ahead'), name.startsWith('behind')];
      const far = ahead || name.startsWith('pace');
      const { hip } = far ? now.aBack : now.aFront;
      const there = ahead || behind ? turn === Number(name.slice(ahead ? 5 : 6)) : turn > TURNS && (Math.round((t / ROUND) * STRIDES) + STRIDES + (far ? 0 : STRIDES / 2)) % STRIDES === Number(name.slice(far ? 4 : 6));
      for (const corner of boxOf(name)) out.push(there ? { x: hip.x + corner.x - HIP.x, y: hip.y + corner.y - HIP.y } : hip);
    } else if (name.startsWith('swing') || name.startsWith('far') || name.startsWith('lift')) {
      const [far, lift] = [name.startsWith('far'), name.startsWith('lift')];
      const [own, side] = [Number(name.slice(far ? 3 : lift ? 4 : 5)), far ? FAR : NEAR];
      const part = far ? now.a.far : now.a.near;
      // Only the drawing of this moment is there
      const there = lift ? turn === own : (far || turn > TURNS) && (Math.round((t / ROUND) * SWINGS) + SWINGS + (far ? 0 : SWINGS / 2)) % SWINGS === own;
      const joint = between(side.back, side.front, part);
      const shoulder = follow({ ...NETS.aJacket[0], ...(lift ? between(RAISED, joint, ease(own, 0, TURNS + 1)) : joint), bend: 0.95, hem: 0, side: 0.6, head: 0, loose: 0 }, BUILDS.a, now.a);
      for (const corner of boxOf(name)) out.push(there ? { x: shoulder.x + corner.x - JOINT.x, y: shoulder.y + corner.y - JOINT.y } : shoulder);
    } else if (name === 'bBasket') {
      for (const corner of boxOf(name)) {
        const point = about(corner, { x: 718, y: 566 }, now.basket.turn);
        out.push({ x: point.x + now.basket.x, y: point.y + now.basket.y });
      }
    } else {
      const leg = name === 'aShoeToo' ? 'aBack' : name === 'aShoeFront' ? 'aFront' : name === 'bShoeBack' ? 'bBack' : 'bFront';
      const { ankle, foot } = now[leg];
      // Both her feet have the shoe that is drawn in full
      const drawn = LEGS[name === 'aShoeToo' ? 'aFront' : leg];
      for (const corner of boxOf(name)) {
        const point = turned({ x: corner.x - drawn.ankle.x, y: corner.y - drawn.ankle.y }, foot - drawn.foot);
        out.push({ x: point.x + ankle.x, y: point.y + ankle.y });
      }
    }
  }
  return out;
}

/** Where the points are in the drawing of a moment. Below what it uses: see worklets.test.ts. */
export function filmAt(t: number): Point[] {
  'worklet';
  const at = Math.max(START, drawnAt(t));
  const drawing = Math.round((at - START) / DRAWN);
  const much = LIVES;
  return meshAt(at).map(({ x, y }, index) => ({
    x: x + Math.sin(index * 12.9898 + (drawing % 4) * 78.233) * much,
    y: y + Math.sin(index * 39.425 + (drawing % 4) * 11.135) * much,
  }));
}
