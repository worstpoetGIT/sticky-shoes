// One question to a server on the internet, with an end to waiting

async function ask<T>(address: string, headers: Record<string, string>, read: (answer: Response) => Promise<T>, who: string): Promise<T> {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), 8000);
  try {
    const answer = await fetch(address, { signal: stop.signal, headers });
    if (!answer.ok) throw new Error(`${who} answered ${answer.status}.`);
    return await read(answer);
  } catch (error) {
    throw stop.signal.aborted ? new Error(`${who} did not answer. Is there internet?`) : error;
  } finally {
    clearTimeout(late);
  }
}
const WHO = 'The weather service';
export const get = (address: string, headers: Record<string, string> = {}, who = WHO): Promise<unknown> => ask(address, headers, (answer) => answer.json(), who);
export const getText = (address: string, who = WHO): Promise<string> => ask(address, {}, (answer) => answer.text(), who);
export const getBytes = (address: string, who = WHO): Promise<Uint8Array> => ask(address, {}, async (answer) => new Uint8Array(await answer.arrayBuffer()), who);
