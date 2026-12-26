/**
 * The widgets, and the card on the lock screen and in the Dynamic Island while a session runs.
 * The widgets need an App Group. Its name is that of whoever signs the app, see WidgetStore.swift.
 */
/** The same names as in src/air/sign.ts. White on nothing: the widget gives them their colour. */
const SIGNS = ['sun', 'moon', 'some', 'some night', 'cloud', 'shower', 'shower night', 'rain', 'snow', 'storm', 'fog'];
const file = (sign) => sign.replace(' ', '-');

require('./rings').write(__dirname);

module.exports = {
  type: 'widget',
  name: 'StickyShoesLive',
  displayName: 'Sticky Shoes',
  bundleIdentifier: '.live',
  deploymentTarget: '16.4',
  images: {
    bottle: '../../assets/widgets/bottle.png',
    bottleInside: '../../assets/widgets/bottle-inside.png',
    ...Object.fromEntries(SIGNS.map((sign) => [`sky-${file(sign)}`, `../../assets/widgets/sky/${file(sign)}.png`])),
  },
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'AppIntents'],
};
