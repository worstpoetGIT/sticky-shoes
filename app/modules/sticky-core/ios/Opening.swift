import AVFoundation
import ExpoModulesCore
import UIKit

/// The two people of the icon walk while the app starts. It is a finished film with a picture for every moment a fast screen can show, in a
/// window of its own over the app: iOS plays it by itself, from before our code is even read, and nothing the app does can hold it up.
/// Everything here happens on the main queue, only the sound has its own.
final class Opening: NSObject {
  static let shared = Opening()
  static let over = Notification.Name("opening.over")
  /// How large the film is, in points. It stands in the middle and is never scaled: a smaller screen only shows less of the paper around it.
  private static let size = CGSize(width: 440, height: 956)
  private static let paper = UIColor(red: 240 / 255, green: 240 / 255, blue: 236 / 255, alpha: 1)
  /// In seconds: the shoe sticks, and comes free
  private static let beats = [1.0, 2.917]
  /// Half as loud as it was recorded
  private static let volume: Float = 0.5
  /// Whatever goes wrong: the app opens
  private static let longest = 12.0

  private let queue = DispatchQueue(label: "opening.sound")
  private var window: UIWindow?
  private var player: AVPlayer?
  private var observers: [Any] = []
  /// Only used on `queue`
  private var sound: AVAudioPlayer?
  private var ended = false
  private var ready = false
  private var leaving = false
  private(set) var isOver = false
  var isOn: Bool { window != nil }

  static func file(_ name: String, _ kind: String) -> URL? {
    [Bundle.main, Bundle(for: Opening.self)].lazy.compactMap { $0.url(forResource: name, withExtension: kind) }.first
  }

  func begin(_ scene: UIWindowScene) {
    guard window == nil, !isOver else { return }
    guard !UIAccessibility.isReduceMotionEnabled, let film = Opening.file("opening", "mp4") else { return finish() }
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .normal + 1
    let page = OpeningPage()
    page.view.backgroundColor = Opening.paper
    page.view.isAccessibilityElement = true
    page.view.accessibilityLabel = "Sticky Shoes"
    page.view.accessibilityTraits = .button
    page.view.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(skip)))
    // The picture of the start, until the first one of the film is there
    let still = UIImageView(image: UIImage(named: "SplashScreenLogo"))
    still.center = CGPoint(x: scene.screen.bounds.midX, y: scene.screen.bounds.midY)
    page.view.addSubview(still)

    let player = AVPlayer(url: film)
    player.isMuted = true
    player.automaticallyWaitsToMinimizeStalling = false
    player.allowsExternalPlayback = false
    player.actionAtItemEnd = .pause
    let layer = AVPlayerLayer(player: player)
    let middle = scene.screen.bounds
    layer.frame = CGRect(x: middle.midX - Opening.size.width / 2, y: middle.midY - Opening.size.height / 2, width: Opening.size.width, height: Opening.size.height)
    page.view.layer.addSublayer(layer)
    window.rootViewController = page
    window.isHidden = false
    (self.window, self.player) = (window, player)

    loadSound()
    let at = { (seconds: Double) in NSValue(time: CMTime(seconds: seconds, preferredTimescale: 600)) }
    observers.append(player.addBoundaryTimeObserver(forTimes: [at(0.01)], queue: queue) { [weak self] in self?.playSound() })
    let feel = UIImpactFeedbackGenerator(style: .medium)
    feel.prepare()
    observers.append(player.addBoundaryTimeObserver(forTimes: Opening.beats.map(at), queue: .main) { feel.impactOccurred() })
    NotificationCenter.default.addObserver(self, selector: #selector(end), name: .AVPlayerItemDidPlayToEndTime, object: player.currentItem)
    NotificationCenter.default.addObserver(self, selector: #selector(end), name: .AVPlayerItemFailedToPlayToEndTime, object: player.currentItem)
    DispatchQueue.main.asyncAfter(deadline: .now() + Opening.longest) { [weak self] in self?.finish() }
    player.play()
    // Onto the screen now, and not only when the start of the app leaves the main queue a moment
    CATransaction.flush()
  }

  /// The pages behind it stand
  func appReady() {
    ready = true
    leave()
  }

  @objc func skip() {
    ended = true
    queue.async { self.sound?.setVolume(0, fadeDuration: 0.2) }
    leave()
  }

  @objc private func end() {
    ended = true
    leave()
  }

  /// The film ends in the dark of the letter. From there the app comes, or when somebody skipped it, from wherever it was.
  private func leave() {
    guard ended, ready, !leaving, let window else { return }
    leaving = true
    window.isUserInteractionEnabled = false
    UIView.animate(withDuration: 0.26, delay: 0, options: .curveEaseInOut) { window.alpha = 0 } completion: { _ in self.finish() }
  }

  private func finish() {
    guard !isOver else { return }
    isOver = true
    observers.forEach { player?.removeTimeObserver($0) }
    observers = []
    NotificationCenter.default.removeObserver(self)
    player?.pause()
    player = nil
    window?.isHidden = true
    window = nil
    queue.async {
      guard self.sound != nil else { return }
      self.sound?.stop()
      self.sound = nil
      let rings = DispatchQueue.main.sync { Ringer.shared.rings }
      if !rings { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
    NotificationCenter.default.post(name: Opening.over, object: nil)
  }

  /// Also when the phone is silent, and wherever its sound goes. Whatever else plays goes on, and iOS lists nothing of it as music.
  private func loadSound() {
    let rings = Ringer.shared.rings
    queue.async {
      guard !rings, let file = Opening.file("opening", "m4a") else { return }
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playback, options: .mixWithOthers)
      try? session.setActive(true)
      self.sound = try? AVAudioPlayer(contentsOf: file)
      self.sound?.volume = Opening.volume
      self.sound?.prepareToPlay()
    }
  }

  private func playSound() {
    guard let sound, let player else { return }
    // Headphones may have taken a moment to wake up
    sound.currentTime = max(0, player.currentTime().seconds)
    sound.play()
  }
}

private final class OpeningPage: UIViewController {
  override var prefersStatusBarHidden: Bool { true }
  override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }
}

/// It begins the first time somebody sees the app, also when iOS had started it before without anybody looking
public final class OpeningAtStart: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    NotificationCenter.default.addObserver(forName: UIScene.willEnterForegroundNotification, object: nil, queue: nil) { note in
      if let scene = note.object as? UIWindowScene { Opening.shared.begin(scene) }
    }
    return true
  }
}
