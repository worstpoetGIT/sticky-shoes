import ActivityKit
import Foundation

// This file is here twice, in targets/_shared and in modules/sticky-core/ios: the app starts the card, another part
// of the app draws it, and iOS brings them together by this name. A test checks that both are the same.

struct LiveAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var paused: Bool
    /// When the clock would have started had there been no pause
    var clockFrom: Date
    /// What the clock shows during a pause
    var seconds: Double
    var metres: Double?
    var toGo: Double?
    /// What comes next on a planned way, and an SF Symbol for it
    var guide: String?
    var sign: String?

    func changed(paused now: Bool, at time: Date) -> ContentState {
      guard now != paused else { return self }
      var next = self
      next.paused = now
      if now { next.seconds = max(0, time.timeIntervalSince(clockFrom)) } else { next.clockFrom = time.addingTimeInterval(-seconds) }
      return next
    }
  }

  var name: String
  /// An SF Symbol
  var symbol: String
}

/// A tap on the card. The app may be asleep or closed, so it is also written down for later.
enum LiveCommand {
  static let key = "live.commands"
  static let posted = Notification.Name("live.command")

  static func send(_ what: String, at time: Date) {
    var waiting = UserDefaults.standard.array(forKey: key) as? [[String: Any]] ?? []
    waiting.append(["do": what, "at": time.timeIntervalSince1970])
    UserDefaults.standard.set(waiting, forKey: key)
    NotificationCenter.default.post(name: posted, object: nil)
  }

  static func take() -> [[String: Any]] {
    defer { UserDefaults.standard.removeObject(forKey: key) }
    return UserDefaults.standard.array(forKey: key) as? [[String: Any]] ?? []
  }
}
