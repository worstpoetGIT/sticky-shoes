import AppIntents
import AudioToolbox
import Foundation

/// The + on the water widget. It runs in the widget itself, so the number changes at once: starting the app for it took
/// seconds. The app takes the drink over when it runs next.
@available(iOS 17.0, *)
struct LogWater: AppIntent {
  static var title: LocalizedStringResource = "Log a bottle of water"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    // The short tap of the Taptic Engine. The haptics of UIKit only work in an app that is open.
    AudioServicesPlaySystemSound(1519)
    WidgetStore.drink()
    return .result()
  }
}

/// The - on the water widget
@available(iOS 17.0, *)
struct UndoWater: AppIntent {
  static var title: LocalizedStringResource = "Take back the last drink"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    AudioServicesPlaySystemSound(1519)
    WidgetStore.undo()
    return .result()
  }
}

/// The rings in the corner of the lock screen. Both the app and the widgets have to know it, or iOS does not open the app.
@available(iOS 18.0, *)
struct OpenStickyShoes: AppIntent {
  static var title: LocalizedStringResource = "Open Sticky Shoes"
  static var isDiscoverable: Bool = false
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult { .result() }
}
