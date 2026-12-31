Pod::Spec.new do |s|
  s.name             = 'StickyCore'
  s.version          = '0.1.0'
  s.summary          = 'The Rust core of Sticky Shoes'
  s.license          = 'AGPL-3.0-only'
  s.author           = 'Sticky Shoes'
  s.homepage         = 'https://github.com/worstpoetGIT/sticky-shoes'
  s.source           = { git: 'https://github.com/worstpoetGIT/sticky-shoes.git' }
  s.platforms        = { :ios => '16.4' }
  s.swift_version    = '5.9'
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit', 'AVFoundation', 'BackgroundTasks', 'CoreBluetooth', 'CoreLocation', 'HealthKit', 'MapKit', 'MediaPlayer', 'UserNotifications', 'WidgetKit'

  s.source_files = '*.{h,swift}'
  # The film of the opening, its sound, and the figures of the wrap
  s.resources = 'opening.{mp4,m4a}', 'wrap-*.mp4'
  # Built from /core by scripts/build-core-ios.sh
  s.vendored_libraries = 'libstickyshoes_core.a'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
