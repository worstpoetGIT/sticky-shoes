// Google tells the balance of a key to no app, only to whoever pays, on its own page. So our app opens that page for them and reads it there.
export const PAGE = 'https://aistudio.google.com/billing';

/** What is on that page right after "Available credits", in dollars. Null: not there, or in other money. */
export function balanceIn(text: string): number | null {
  const found = /^\s*(?:US)?\s*(-?)\s*(?:US)?\$\s*(-?)\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?(?![\d.,]*\d)/.exec(text);
  if (!found) return null;
  const amount = Number(found[3].replaceAll(',', '') + (found[4] ?? ''));
  return found[1] || found[2] ? -amount : amount;
}

/** Where the page has gone: Google asks who it is on another address */
export function placeOf(url: string): 'billing' | 'sign-in' | 'elsewhere' {
  const [, host = '', path = ''] = /^https:\/\/([^/?#]+)([^?#]*)/.exec(url) ?? [];
  if (host === 'aistudio.google.com') return path.replace(/\/$/, '').endsWith('/billing') ? 'billing' : 'elsewhere';
  return host.startsWith('accounts.google.') ? 'sign-in' : 'elsewhere';
}

/**
 * Runs in the page, and only on the page of the credits: never where somebody types a password. It hands over nothing but the few letters
 * after "Available credits", as soon as they have stayed the same for a moment.
 */
export const READER = `(function () {
  if (location.protocol !== 'https:' || location.hostname !== 'aistudio.google.com' || window.stickyReader) return;
  window.stickyReader = true;
  var last = '', same = 0;
  setInterval(function () {
    if (!/\\/billing\\/?$/.test(location.pathname)) return;
    var text = document.body ? document.body.innerText : '';
    var at = text.search(/available credits?/i);
    var next = at < 0 ? '' : text.slice(at).replace(/^available credits?/i, '').trim().slice(0, 24);
    same = next && next === last ? same + 1 : 0;
    last = next;
    if (same === 2) window.ReactNativeWebView.postMessage(next);
  }, 600);
})(); true;`;
