// Google tells the credits of a key to no app, only to whoever pays, on its own page. So our app opens that page for them and reads it there.
export const PAGE = 'https://aistudio.google.com/billing';

/** The amount at the beginning of these words, exactly as Google writes it. Null: something else stands there. */
export const amountIn = (text: string) => /^\s*(-?\s?(?:US)?[$€£]\s?-?\d[\d.,]*\d|-?\d[\d.,]*\d\s?€)(?![\d.,]*\d)/.exec(text)?.[1].trim() ?? null;

/** Where the page has gone: Google asks who it is on another address */
export function placeOf(url: string): 'billing' | 'sign-in' | 'elsewhere' {
  const [, host = '', path = ''] = /^https:\/\/([^/?#]+)([^?#]*)/.exec(url) ?? [];
  if (host === 'aistudio.google.com') return path.replace(/\/$/, '').endsWith('/billing') ? 'billing' : 'elsewhere';
  return host.startsWith('accounts.google.') ? 'sign-in' : 'elsewhere';
}

/**
 * Runs in the page, and only on the page of the credits: never where somebody types a password. It hands over nothing but the few letters
 * after "Credit balance", when they are an amount and have stayed the same for a moment.
 */
export const READER = `(function () {
  if (location.protocol !== 'https:' || location.hostname !== 'aistudio.google.com' || window.stickyReader) return;
  window.stickyReader = true;
  var last = '', same = 0;
  setInterval(function () {
    if (!/\\/billing\\/?$/.test(location.pathname)) return;
    var text = document.body ? document.body.innerText : '';
    var found = /(?:credit balance|available credits?)\\s*(-?\\s?(?:US)?[$€£]\\s?-?\\d[\\d.,]*|-?\\d[\\d.,]*\\s?€)/i.exec(text);
    var next = found ? found[1] : '';
    same = next && next === last ? same + 1 : 0;
    last = next;
    if (same === 2) window.ReactNativeWebView.postMessage(next);
  }, 600);
})(); true;`;
