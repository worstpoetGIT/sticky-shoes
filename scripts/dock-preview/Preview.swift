import UIKit

// Shows the glass footer over cards like those of the app, to look at it on a simulator. TRACK: none, clear or regular. BLACK: 0 to 1.
@main
final class Preview: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds)
    window?.rootViewController = Page()
    window?.makeKeyAndVisible()
    return true
  }
}

final class Page: UIViewController {
  private let dock = Dock()
  private let scroll = UIScrollView()

  override func viewDidLoad() {
    super.viewDidLoad()
    overrideUserInterfaceStyle = .dark
    view.backgroundColor = .black
    view.addSubview(scroll)
    let track = ProcessInfo.processInfo.environment["TRACK"] ?? "clear"
    dock.track = Dock.Track(rawValue: track) ?? .clear
    if let black = ProcessInfo.processInfo.environment["BLACK"].flatMap(Double.init) { dock.black = black }
    dock.accessibilityIdentifier = "dock"
    view.addSubview(dock)
    let rows: [(String, String, UIColor)] = [
      ("Steps", "9,337", .systemGreen), ("Water", "1,500 ml", .systemBlue), ("Sleep", "5 h 43 min", .systemPurple),
      ("Calories", "288 kcal", .systemRed), ("Exercise", "62 min", UIColor(red: 0.149, green: 0.6, blue: 0.149, alpha: 1)), ("Heart", "64 bpm", .systemPink),
      ("Distance", "9.8 km", .systemTeal), ("Stand", "9 h", .systemOrange), ("Oxygen", "97 %", .systemCyan), ("Weight", "Target", .systemMint),
    ]
    for (index, row) in rows.enumerated() {
      let card = UIView(frame: CGRect(x: 16, y: 70 + CGFloat(index) * 96, width: UIScreen.main.bounds.width - 32, height: 84))
      card.backgroundColor = index % 3 == 1 ? row.2 : UIColor(white: 0.04, alpha: 1)
      card.layer.cornerRadius = 22
      let label = UILabel(frame: card.bounds.insetBy(dx: 18, dy: 8))
      label.numberOfLines = 2
      label.text = "\(row.0)\n\(row.1)"
      label.font = .systemFont(ofSize: 24, weight: .bold)
      label.textColor = index % 3 == 1 ? .white : row.2
      card.addSubview(label)
      scroll.addSubview(card)
    }
    scroll.contentSize = CGSize(width: 0, height: 70 + 96 * CGFloat(rows.count) + 120)
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    scroll.frame = view.bounds
    dock.frame = CGRect(x: 16, y: view.bounds.height - 34 - 62, width: 66 * CGFloat(DockIcon.allCases.count) + 8, height: 62)
  }
}
