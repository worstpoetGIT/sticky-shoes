// Where the wearer is, as Huawei divides the world. Only for the watch: it is not sent anywhere else.

const EUROPE = 'AD AL AT AU BA BE BG CA CH CY CZ DE DK EE ES FI FO FR GB GL GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO NZ PL PT RO RS SE SI SK SM TR UA VA'.split(' ');

/** From a language like en-IE. Nothing when there is no country in it. */
export function countryOf(locale: string): { country: string; site: number } | null {
  const country = locale.split('-').slice(1).find((part) => /^[A-Z]{2}$/.test(part));
  if (!country) return null;
  return { country, site: country === 'CN' ? 1 : country === 'RU' ? 8 : EUROPE.includes(country) ? 7 : 5 };
}
