/** The card on the lock screen and in the Dynamic Island while a session runs. It needs no App Group. */
module.exports = {
  type: 'widget',
  name: 'StickyShoesLive',
  displayName: 'Sticky Shoes',
  bundleIdentifier: '.live',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'AppIntents'],
};
