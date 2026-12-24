import AVFoundation
import MediaPlayer
import UIKit

/// What plays on the iPhone, for the music page of the watch.
///
/// Apple Music has an official way. For other players there is none, so for those this asks the part of iOS that the
/// lock screen uses too. That one is not documented and may be closed to us: everything here also works without it.
final class Music {
  static let shared = Music()
  static let loudest = 16
  var onChange: (() -> Void)?

  private var listening = false
  /// Which of the two was playing last, so that "play" after "pause" goes to the same one
  private var appleMusicLast = false
  private lazy var volumeView = MPVolumeView(frame: .zero)

  static var allowed: Bool { MPMediaLibrary.authorizationStatus() == .authorized }

  static func allow(_ done: @escaping (Bool) -> Void) {
    MPMediaLibrary.requestAuthorization { status in DispatchQueue.main.async { done(status == .authorized) } }
  }

  /// Nil without permission: asking for it is up to the settings page
  private var appleMusic: MPMusicPlayerController? {
    Music.allowed ? MPMusicPlayerController.systemMusicPlayer : nil
  }
  private var isAppleMusic: Bool {
    guard let player = appleMusic else { return false }
    if player.playbackState == .playing { appleMusicLast = true } else if othersPlay { appleMusicLast = false }
    return appleMusicLast
  }
  private var othersPlay: Bool { AVAudioSession.sharedInstance().isOtherAudioPlaying }
  private var slider: UISlider? { volumeView.subviews.lazy.compactMap { $0 as? UISlider }.first }

  /// `source` is for the log
  func now(_ done: @escaping ([String: Any]) -> Void) {
    listen()
    let volume = Int((AVAudioSession.sharedInstance().outputVolume * Float(Music.loudest)).rounded())
    func answer(_ title: String?, _ artist: String?, _ playing: Bool, _ source: String) {
      done([
        "title": title.flatMap { $0.isEmpty ? nil : $0 } ?? "Music on your iPhone", "artist": artist ?? "", "playing": playing,
        "volume": volume, "loudest": Music.loudest, "source": source,
      ])
    }
    if isAppleMusic, let player = appleMusic {
      return answer(player.nowPlayingItem?.title, player.nowPlayingItem?.artist, player.playbackState == .playing, "Apple Music")
    }
    let playing = othersPlay
    Remote.info { info in
      guard let info else { return answer(nil, nil, playing, "iOS does not say") }
      let rate = (info["kMRMediaRemoteNowPlayingInfoPlaybackRate"] as? NSNumber)?.doubleValue
      answer(
        info["kMRMediaRemoteNowPlayingInfoTitle"] as? String, info["kMRMediaRemoteNowPlayingInfoArtist"] as? String,
        rate.map { $0 > 0 } ?? playing, "iOS")
    }
  }

  /// Answers with who was asked, for the log
  func press(_ button: String) -> String {
    if button == "louder" || button == "softer" {
      let step: Float = 1 / Float(Music.loudest)
      return turn(to: AVAudioSession.sharedInstance().outputVolume + (button == "louder" ? step : -step))
    }
    if isAppleMusic, let player = appleMusic {
      switch button {
      case "play": player.play()
      case "pause": player.pause()
      case "next": player.skipToNextItem()
      default: player.skipToPreviousItem()
      }
      return "Apple Music"
    }
    if let taken = Remote.send(button) { return taken ? "iOS took it" : "iOS refused it" }
    return "nobody to ask"
  }

  func volume(_ level: Int) -> String { turn(to: Float(level) / Float(Music.loudest)) }

  private func turn(to volume: Float) -> String {
    guard let slider else { return "no volume control" }
    slider.setValue(min(1, max(0, volume)), animated: false)
    slider.sendActions(for: .valueChanged)
    return "volume"
  }

  private func listen() {
    if listening { return }
    listening = true
    Remote.listen()
    let names: [Notification.Name] = [
      .MPMusicPlayerControllerNowPlayingItemDidChange, .MPMusicPlayerControllerPlaybackStateDidChange,
      Notification.Name("kMRMediaRemoteNowPlayingInfoDidChangeNotification"),
      Notification.Name("kMRMediaRemoteNowPlayingApplicationIsPlayingDidChangeNotification"),
    ]
    for name in names {
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in self?.onChange?() }
    }
    appleMusic?.beginGeneratingPlaybackNotifications()
  }
}

/// The undocumented part, looked up while running: missing functions are simply not there
private enum Remote {
  private typealias Send = @convention(c) (Int32, CFDictionary?) -> Bool
  private typealias Info = @convention(c) (DispatchQueue, @escaping @convention(block) (CFDictionary?) -> Void) -> Void
  private typealias Listen = @convention(c) (DispatchQueue) -> Void

  private static let library = dlopen("/System/Library/PrivateFrameworks/MediaRemote.framework/MediaRemote", RTLD_LAZY)
  private static func find<T>(_ name: String, as type: T.Type) -> T? {
    guard let library, let found = dlsym(library, name) else { return nil }
    return unsafeBitCast(found, to: type)
  }
  private static let commands: [String: Int32] = ["play": 0, "pause": 1, "next": 4, "previous": 5]

  static func send(_ button: String) -> Bool? {
    guard let command = commands[button], let send = find("MRMediaRemoteSendCommand", as: Send.self) else { return nil }
    return send(command, nil)
  }

  static func listen() {
    find("MRMediaRemoteRegisterForNowPlayingNotifications", as: Listen.self)?(.main)
  }

  /// Nil when iOS says nothing, or not soon
  static func info(_ done: @escaping ([String: Any]?) -> Void) {
    guard let ask = find("MRMediaRemoteGetNowPlayingInfo", as: Info.self) else { return done(nil) }
    var answered = false
    let once: ([String: Any]?) -> Void = { info in
      if answered { return }
      answered = true
      done(info)
    }
    ask(.main) { info in
      let known = info as? [String: Any]
      once(known?.isEmpty == false ? known : nil)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { once(nil) }
  }
}
