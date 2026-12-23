import Foundation

// This file is here twice, in targets/_shared and in modules/sticky-core/ios: the app writes what the widgets show.
// A test checks that both are the same.

enum WidgetStore {
  /// Goes from the widget to the app, which hears it as soon as it is running
  static let tapped = "stickyshoes.widget.drink"
  private static let shownKey = "widget.shown"
  /// Every drink has its own entry: app and widget write at the same time, and one list would lose a drink then
  private static let drinkKey = "widget.drink."

  struct Night: Codable {
    var minutes: Int
    /// Seconds since 1970
    var start: Double
    var end: Double
    var score: Int?
  }

  struct Shown: Codable {
    /// 2026-12-22: on another day all of it has to start again
    var day: String
    var steps: Int?
    var metres: Double?
    /// Move, exercise, stand. 1 is a reached goal.
    var rings: [Double]
    var sleep: Night?
    var drunk: Int
    var goal: Int
    var bottle: Int

    func on(_ date: Date) -> Shown {
      guard WidgetStore.dayId(date) != day else { return self }
      return Shown(day: WidgetStore.dayId(date), rings: [0, 0, 0], drunk: 0, goal: goal, bottle: bottle)
    }
  }

  /// Tapped on the widget, and not taken over by the app yet
  struct Drink: Codable {
    var id: String
    var ml: Int
    var time: Double
  }

  static func dayId(_ date: Date) -> String {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  /// Nil when the signature of the app has no App Group: then app and widget cannot reach each other
  static let shared: UserDefaults? = group.flatMap { UserDefaults(suiteName: $0) }

  static func save(_ text: String?, took: [String]) {
    guard let shared else { return }
    if let text { shared.set(Data(text.utf8), forKey: shownKey) } else { shared.removeObject(forKey: shownKey) }
    for id in took { shared.removeObject(forKey: drinkKey + id) }
  }

  static func drinks() -> [Drink] {
    guard let shared else { return [] }
    return shared.dictionaryRepresentation()
      .filter { $0.key.hasPrefix(drinkKey) }
      .compactMap { ($0.value as? Data).flatMap { try? JSONDecoder().decode(Drink.self, from: $0) } }
      .sorted { $0.time < $1.time }
  }

  /// With the drinks the app has not seen yet
  static func shown(at date: Date) -> Shown? {
    guard let data = shared?.data(forKey: shownKey), var all = try? JSONDecoder().decode(Shown.self, from: data) else { return nil }
    all = all.on(date)
    all.drunk += drinks().filter { dayId(Date(timeIntervalSince1970: $0.time)) == all.day }.reduce(0) { $0 + $1.ml }
    return all
  }

  static func drink() {
    guard let shared, let ml = shown(at: Date())?.bottle, ml > 0 else { return }
    let now = Date().timeIntervalSince1970
    let id = "widget-\(Int(now * 1000))"
    guard let data = try? JSONEncoder().encode(Drink(id: id, ml: ml, time: now)) else { return }
    shared.set(data, forKey: drinkKey + id)
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(tapped as CFString), nil, nil, true)
  }

  // Whoever signs the app decides what the group is called, so the name is looked up in the signature.
  // App and widget both take the first one that works.
  private static let group: String? = {
    let own = Bundle.main.bundleURL
    let app = own.pathExtension == "appex" ? own.deletingLastPathComponent().deletingLastPathComponent() : own
    var names: [String] = []
    for bundle in [app, own] where names.isEmpty {
      names = groups(in: bundle.appendingPathComponent("embedded.mobileprovision"))
    }
    if names.isEmpty, let program = Bundle.main.executableURL { names = groups(in: program) }
    return names.sorted().first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
  }()

  /// The list is readable text, both in the profile and in the signature at the end of a program
  private static func groups(in file: URL) -> [String] {
    guard let data = try? Data(contentsOf: file, options: .mappedIfSafe),
      let key = data.range(of: Data("<key>com.apple.security.application-groups</key>".utf8), options: .backwards),
      let end = data.range(of: Data("</array>".utf8), in: key.upperBound..<data.endIndex),
      end.lowerBound - key.upperBound < 10_000
    else { return [] }
    return String(decoding: data[key.upperBound..<end.lowerBound], as: UTF8.self)
      .components(separatedBy: "<string>").dropFirst()
      .compactMap { $0.components(separatedBy: "</string>").first }
      .filter { $0.hasPrefix("group.") }
  }
}
