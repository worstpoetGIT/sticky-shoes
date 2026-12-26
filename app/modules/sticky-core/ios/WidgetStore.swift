import Foundation

// This file is here twice, in targets/_shared and in modules/sticky-core/ios: the app writes what the widgets show.
// A test checks that both are the same.

enum WidgetStore {
  /// Goes from the widget to the app, which hears it as soon as it is running
  static let tapped = "stickyshoes.widget.drink"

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
    var drinks: [Drink]
    var goal: Int
    var bottle: Int
    var drunk: Int { drinks.reduce(0) { $0 + $1.ml } }

    func on(_ date: Date) -> Shown {
      guard WidgetStore.dayId(date) != day else { return self }
      return Shown(day: WidgetStore.dayId(date), rings: [0, 0, 0], drinks: [], goal: goal, bottle: bottle)
    }
  }

  struct Drink: Codable {
    var id: String
    var ml: Int
    /// Seconds since 1970
    var time: Double
  }

  /// A tap on the widget that the app has not taken over yet
  struct Tap: Codable {
    /// Its file, and the order of the taps
    var key: String
    var drink: Drink
    /// The drink was taken back, not logged
    var gone: Bool
  }

  static func dayId(_ date: Date) -> String {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  // Files, not UserDefaults: each program keeps its own copy of those, and the widget went on showing an old one.
  // Every tap has its own file: app and widget write at the same time, and one list would lose a tap then.

  /// Nil when the signature of the app has no App Group: then app and widget cannot reach each other
  static let folder: URL? = group.flatMap { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) }.flatMap {
    let folder = $0.appendingPathComponent("widget", isDirectory: true)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder
  }

  static func save(_ text: String?, took: [String]) {
    guard let folder else { return }
    let shown = folder.appendingPathComponent("shown.json")
    if let text { try? Data(text.utf8).write(to: shown, options: .atomic) } else { try? FileManager.default.removeItem(at: shown) }
    for key in took { try? FileManager.default.removeItem(at: folder.appendingPathComponent(key)) }
  }

  /// What the water widget last drew. iOS decides when that happens, so the app looks whether it did.
  static var drawn: Int? {
    get { (folder.flatMap { try? String(contentsOf: $0.appendingPathComponent("drawn"), encoding: .utf8) }).flatMap { Int($0) } }
    set {
      guard let folder, let newValue else { return }
      try? Data(String(newValue).utf8).write(to: folder.appendingPathComponent("drawn"), options: .atomic)
    }
  }

  static func taps() -> [Tap] {
    guard let folder, let names = try? FileManager.default.contentsOfDirectory(atPath: folder.path) else { return [] }
    return names.filter { $0.hasPrefix("tap-") }.sorted().compactMap { name in
      (try? Data(contentsOf: folder.appendingPathComponent(name))).flatMap { try? JSONDecoder().decode(Tap.self, from: $0) }
    }
  }

  /// With the taps the app has not seen yet
  static func shown(at date: Date) -> Shown? {
    guard let folder, let data = try? Data(contentsOf: folder.appendingPathComponent("shown.json")),
      var all = try? JSONDecoder().decode(Shown.self, from: data)
    else { return nil }
    all = all.on(date)
    for tap in taps() where dayId(Date(timeIntervalSince1970: tap.drink.time)) == all.day {
      all.drinks.removeAll { $0.id == tap.drink.id }
      if !tap.gone { all.drinks.append(tap.drink) }
    }
    return all
  }

  static func drink() {
    guard let ml = shown(at: Date())?.bottle, ml > 0 else { return }
    let now = Date().timeIntervalSince1970
    tap(Drink(id: "widget-\(Int(now * 1000))", ml: ml, time: now), gone: false)
  }

  /// Takes back the last drink of today, wherever it was logged
  static func undo() {
    guard let last = shown(at: Date())?.drinks.max(by: { $0.time < $1.time }) else { return }
    tap(last, gone: true)
  }

  private static func tap(_ drink: Drink, gone: Bool) {
    guard let folder else { return }
    let key = "tap-\(Int(Date().timeIntervalSince1970 * 1000)).json"
    guard let data = try? JSONEncoder().encode(Tap(key: key, drink: drink, gone: gone)) else { return }
    try? data.write(to: folder.appendingPathComponent(key), options: .atomic)
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(tapped as CFString), nil, nil, true)
  }

  // MARK: Weather

  /// The weather of the place on the weather page, with a sentence for every hour, see src/air/widget.ts
  struct Sky: Codable {
    var place: String
    var hours: [Hour]

    struct Hour: Codable {
      /// When it begins, in seconds since 1970
      var time: Double
      var now: String
      /// The same as a number, and the lowest and highest of the day
      var degrees: Double?
      var low: Double?
      var high: Double?
      var feels: String?
      var sign: String
      var what: String
      var when: String
      var wear: String
      var run: String
      var walk: String
    }
  }

  static func save(sky text: String?) {
    guard let file = folder?.appendingPathComponent("sky.json") else { return }
    if let text { try? Data(text.utf8).write(to: file, options: .atomic) } else { try? FileManager.default.removeItem(at: file) }
  }

  static func sky() -> Sky? {
    guard let file = folder?.appendingPathComponent("sky.json"), let data = try? Data(contentsOf: file) else { return nil }
    return try? JSONDecoder().decode(Sky.self, from: data)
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
