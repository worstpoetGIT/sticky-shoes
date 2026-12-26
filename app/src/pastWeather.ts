// Every workout outside gets the weather it had, once. Only when someone uses the weather at all, and only roughly from where.
import { ACTIVITIES } from './activities';
import { mixed } from './air/mix';
import { weatherDuring } from './air/past';
import { getData, routeOf, saveHad } from './data';
import { log } from './log';
import { pastAddressFor } from './sky';
import { get } from './ask';
import { chosenArea, lastSpot } from './weather';

const DAY = 86_400_000;
/** The service knows about three months */
const BACK = 88 * DAY;
/** At a time, so that the first look does not take minutes. The next ones come with the next sync. */
const MOST = 8;
const failed = new Set<string>();
let going = false;

export async function fillWeather() {
  const area = chosenArea();
  if (!area || going) return;
  going = true;
  try {
    const now = Date.now();
    const open = getData().activity.filter(({ id, type, time, end, weather }) => ACTIVITIES[type]?.outdoor && !weather && !failed.has(id) && time > now - BACK && (end ?? time) < now);
    let count = 0;
    for (const { id, time, end, minutes } of open.reverse().slice(0, MOST)) {
      const [first] = routeOf(id);
      const spot = first ? { lat: first[0], lon: first[1] } : 'here' in area ? await lastSpot() : area;
      if (!spot) continue;
      const until = end ?? time + minutes * 60_000;
      const day = (at: number) => new Date(at).toISOString().slice(0, 10);
      try {
        const had = weatherDuring(mixed(await get(pastAddressFor(spot.lat, spot.lon, day(time), day(until + 2 * 3_600_000)))), time, until);
        if (had) {
          saveHad(id, had);
          count++;
        } else failed.add(id);
      } catch (error) {
        log(`✗ Weather of a workout: ${error}`);
        break; // no internet: later
      }
    }
    if (count) log(`✓ Weather for ${count} workout(s)`);
  } finally {
    going = false;
  }
}
