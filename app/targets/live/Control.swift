import AppIntents
import SwiftUI
import WidgetKit

/// The rings in a corner of the lock screen, in place of the torch or the camera, and in the Control Center.
/// iOS shows only symbols there, see rings.js. A ring is closed when its goal is reached and never before.
@available(iOS 18.0, *)
struct RingsNow: ControlValueProvider {
  /// Of each ring, from the outside, as in rings.js
  private static let steps = [10.0, 10.0, 6.0]

  /// The name of the symbol
  static func symbol(_ rings: [Double]) -> String {
    let parts = (0..<3).map { index -> String in
      let part = index < rings.count ? rings[index] : 0
      // Nothing, a dot from the first bit on, and then step by step
      let state = part > 0 ? 1 + Int((min(part, 1) * steps[index] + 1e-9).rounded(.down)) : 0
      return String(UnicodeScalar(UInt8(97 + state)))
    }
    return "rings-" + parts.joined()
  }

  var previewValue: String { RingsNow.symbol([0.7, 1, 0.5]) }

  func currentValue() async throws -> String {
    RingsNow.symbol(WidgetStore.shown(at: Date())?.rings ?? [])
  }
}

@available(iOS 18.0, *)
struct RingsControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "rings", provider: RingsNow()) { symbol in
      ControlWidgetButton(action: OpenStickyShoes()) {
        Label("Rings", image: symbol)
      }
    }
    .displayName("Rings")
    .description("Move, exercise and stand of today. Opens Sticky Shoes.")
  }
}
