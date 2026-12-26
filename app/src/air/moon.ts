// Where the moon is and how much of it is lit, worked out here. After Jean Meeus, "Astronomical Algorithms", with the largest terms
// only: right to about a minute for the phases and a few minutes for rising and setting. Times in milliseconds.

const DEG = Math.PI / 180;
const DAY = 86_400_000;
const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
const [sin, cos] = [(degrees: number) => Math.sin(degrees * DEG), (degrees: number) => Math.cos(degrees * DEG)];
/** Centuries since the year 2000 */
const century = (time: number) => (time / DAY + 2440587.5 - 2451545) / 36525;

function moonAt(time: number) {
  const t = century(time);
  const L = turn(218.3164477 + 481267.88123421 * t);
  const D = turn(297.8501921 + 445267.1114034 * t);
  const M = turn(357.5291092 + 35999.0502909 * t);
  const N = turn(134.9633964 + 477198.8675055 * t);
  const F = turn(93.272095 + 483202.0175233 * t);
  const long = L + 6.288774 * sin(N) + 1.274027 * sin(2 * D - N) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * N) - 0.185116 * sin(M) - 0.114332 * sin(2 * F)
    + 0.058793 * sin(2 * D - 2 * N) + 0.057066 * sin(2 * D - M - N) + 0.053322 * sin(2 * D + N) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - N) - 0.03472 * sin(D) - 0.030383 * sin(M + N);
  const lat = 5.128122 * sin(F) + 0.280602 * sin(N + F) + 0.277693 * sin(N - F) + 0.173237 * sin(2 * D - F) + 0.055413 * sin(2 * D - N + F) + 0.046271 * sin(2 * D - N - F) + 0.032573 * sin(2 * D + F);
  const far = 385000.56 - 20905.355 * cos(N) - 3699.111 * cos(2 * D - N) - 2955.968 * cos(2 * D) - 569.925 * cos(2 * N);
  return { long: turn(long), lat, far, t };
}
function sunLong(t: number) {
  const M = turn(357.52911 + 35999.05029 * t);
  return turn(280.46646 + 36000.76983 * t + (1.914602 - 0.004817 * t) * sin(M) + 0.019993 * sin(2 * M) - 0.00569);
}
/** How far the moon is ahead of the sun: 0 is new, 180 is full */
const ahead = (time: number) => {
  const { long, t } = moonAt(time);
  return turn(long - sunLong(t));
};

export function lightAt(time: number) {
  const { lat } = moonAt(time);
  const phase = ahead(time);
  return { lit: (1 - cos(phase) * cos(lat)) / 2, growing: phase < 180 };
}

/** The next time the moon is as far ahead as that */
export function nextPhase(from: number, wanted: 0 | 180): number {
  const speed = 360 / (29.530588 * DAY);
  let time = from + turn(wanted - ahead(from)) / speed;
  for (let round = 0; round < 6; round++) {
    const off = ((ahead(time) - wanted + 540) % 360) - 180;
    time -= off / speed;
  }
  return time < from ? nextPhase(from + 2 * DAY, wanted) : time;
}

/** How high it stands above the horizon there, in degrees, from its middle to where it seems to touch it */
function height(time: number, lat: number, lon: number) {
  const { long, lat: beta, far, t } = moonAt(time);
  const tilt = 23.4392911 - 0.0130042 * t;
  const right = Math.atan2(sin(long) * cos(tilt) - Math.tan(beta * DEG) * sin(tilt), cos(long)) / DEG;
  const up = Math.asin(sin(beta) * cos(tilt) + cos(beta) * sin(tilt) * sin(long)) / DEG;
  const star = turn(280.46061837 + 360.98564736629 * (time / DAY + 2440587.5 - 2451545));
  const hour = star + lon - right;
  const high = Math.asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(hour)) / DEG;
  // The air bends the light up, and we are not in the middle of the earth
  const parallax = Math.asin(6378.14 / far) / DEG;
  return high - (0.7275 * parallax - 34 / 60);
}

/** On the 24 hours from this midnight. Null: on some days it does not. */
export function riseAndSet(midnight: number, lat: number, lon: number): { rise: number | null; set: number | null } {
  const step = 10 * 60_000;
  let [rise, set]: (number | null)[] = [null, null];
  let before = height(midnight, lat, lon);
  for (let time = midnight + step; time <= midnight + DAY; time += step) {
    const now = height(time, lat, lon);
    if (before < 0 !== now < 0) {
      const crossed = time - step + (step * before) / (before - now);
      if (now > 0) rise ??= crossed;
      else set ??= crossed;
    }
    before = now;
  }
  return { rise, set };
}

/** How high the middle of the sun stands above the horizon there, in degrees */
export function sunAt(time: number, lat: number, lon: number): number {
  const t = century(time);
  const long = sunLong(t);
  const tilt = 23.4392911 - 0.0130042 * t;
  const right = Math.atan2(sin(long) * cos(tilt), cos(long)) / DEG;
  const up = Math.asin(sin(tilt) * sin(long)) / DEG;
  const star = turn(280.46061837 + 360.98564736629 * (time / DAY + 2440587.5 - 2451545));
  return Math.asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(star + lon - right)) / DEG;
}
