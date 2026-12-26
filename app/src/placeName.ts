// What a place is called in our app: "Dublin 2" or "Dún Laoghaire", never a whole address.

export type Address = { postalCode?: string | null; city?: string | null; district?: string | null; subregion?: string | null; region?: string | null };

/** 2 out of "D02 X000" or "Dublin 2" */
const partOfDublin = (text: string) => /\b(?:D|Dublin\s*)0?(6W|2[0-4]|1\d|[1-9])\b/i.exec(text)?.[1].toUpperCase();

export function shortName({ postalCode, city, district, subregion, region }: Address): string | null {
  const part = partOfDublin([postalCode, city, district].filter(Boolean).join(' , '));
  if (part) return `Dublin ${part}`;
  // Around Dublin the town says more than the city
  const town = city && !/^dublin$/i.test(city) ? city : (district ?? city);
  return town || subregion || region || null;
}

/** The same out of what a search found, for when the iPhone cannot say more. `area`: "Dublin, D02 X000" */
export function shortOf({ name, area }: { name: string; area: string }): string {
  const part = partOfDublin(`${area} , ${name}`);
  if (part) return `Dublin ${part}`;
  // A house has a number, and a town has none
  const town = /\d|,/.test(name) ? area.split(',')[0].trim() || name.split(',').map((one) => one.trim()).filter((one) => one && !/\d/.test(one)).pop() : name;
  return (town || name).slice(0, 30);
}
