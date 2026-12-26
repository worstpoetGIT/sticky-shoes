import CoreText
import SwiftUI

/// The letters inside the cards of our app, as in src/letters.ts
enum Letters: String, CaseIterable {
  case regular = "OpenSauceOne-Regular"
  case semibold = "OpenSauceOne-SemiBold"
  case bold = "OpenSauceOne-Bold"

  /// They are drawn bigger than the letters of the iPhone. This makes them as big and as wide as those.
  private static let smaller = 0.94

  private static let ready: Void = {
    for face in allCases {
      let found = Bundle.main.url(forResource: face.rawValue, withExtension: "ttf")
        ?? Bundle.main.url(forResource: face.rawValue, withExtension: "ttf", subdirectory: "assets")
      if let found { CTFontManagerRegisterFontsForURL(found as CFURL, .process, nil) }
    }
  }()

  /// Exactly this big, where the place for it is drawn
  func size(_ points: Double) -> Font {
    _ = Letters.ready
    return .custom(rawValue, fixedSize: points * Letters.smaller)
  }

  /// Bigger for who has set bigger letters on the iPhone
  func like(_ style: Font.TextStyle) -> Font {
    _ = Letters.ready
    let points: Double = switch style {
    case .title: 28
    case .title2: 22
    case .title3: 20
    case .subheadline: 15
    case .footnote: 13
    default: 12
    }
    return .custom(rawValue, size: points * Letters.smaller, relativeTo: style)
  }
}
