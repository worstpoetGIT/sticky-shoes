/**
 * The widgets, and the card on the lock screen and in the Dynamic Island while a session runs.
 * The widgets need an App Group. Its name is that of whoever signs the app, see WidgetStore.swift.
 */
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
  },
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'AppIntents'],
};
