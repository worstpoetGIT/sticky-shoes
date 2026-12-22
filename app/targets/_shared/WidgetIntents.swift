import ActivityKit
import AppIntents
import Foundation

/// The + on the water widget. As a LiveActivityIntent it runs inside the app, which iOS starts for it when needed:
/// only the app can bring the drink to the watch.
@available(iOS 17.0, *)
struct LogWater: LiveActivityIntent {
  static var title: LocalizedStringResource = "Log a bottle of water"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    await MainActor.run { WidgetStore.drink() }
    return .result()
  }
}
