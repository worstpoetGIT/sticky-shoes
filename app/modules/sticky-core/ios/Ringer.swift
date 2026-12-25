import AVFoundation
import UIKit
import UserNotifications

/// The watch looks for this phone: it rings until it is found, also in silent mode, and at most for a minute.
///
/// iOS only lets a sleeping app begin with sound when it may play in the background and does not ask others to stop.
/// A notification goes along, for when iOS refuses even so. That one is silent in silent mode.
final class Ringer {
  static let shared = Ringer()
  private static let notice = "find.phone"
  private var player: AVAudioPlayer?
  private var before: Float?
  private var end: DispatchWorkItem?

  static func allowed(_ done: @escaping (Bool) -> Void) {
    UNUserNotificationCenter.current().getNotificationSettings { settings in done(settings.authorizationStatus == .authorized) }
  }
  static func allow(_ done: @escaping (Bool) -> Void) {
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { yes, _ in done(yes) }
  }

  /// Answers with what happened, for the log
  func ring() -> String {
    if player?.isPlaying == true { return "rings already" }
    let content = UNMutableNotificationContent()
    content.title = "Your watch is looking for this phone"
    content.body = "Open Sticky Shoes and tap Found."
    content.sound = .default
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Ringer.notice, content: content, trigger: nil))
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, options: [.mixWithOthers, .duckOthers])
      try session.setActive(true)
      before = session.outputVolume
      _ = Music.shared.volume(Music.loudest)
      let player = try AVAudioPlayer(data: Ringer.sound)
      player.numberOfLoops = -1
      player.volume = 1
      guard player.play() else { throw NSError(domain: "Ringer", code: 1) }
      self.player = player
      let end = DispatchWorkItem { [weak self] in self?.quiet() }
      self.end = end
      DispatchQueue.main.asyncAfter(deadline: .now() + 60, execute: end)
      return "rings"
    } catch {
      quiet(keepNotice: true)
      return "iOS refused the sound: \(error.localizedDescription)"
    }
  }

  func quiet(keepNotice: Bool = false) {
    end?.cancel()
    end = nil
    if !keepNotice { UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [Ringer.notice]) }
    guard player != nil || before != nil else { return }
    player?.stop()
    player = nil
    if let before { _ = Music.shared.volume(Int((before * Float(Music.loudest)).rounded())) }
    before = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  /// Three quick high tones and a rest, made here: a WAV of 16 bits
  private static let sound: Data = {
    let rate = 22_050
    var samples = [Int16](repeating: 0, count: rate * 6 / 5)
    for beep in 0..<3 {
      for at in 0..<(rate * 14 / 100) {
        let time = Double(at) / Double(rate)
        let edge = min(1, min(time, 0.14 - time) * 200)
        let wave = sin(2 * .pi * 2093 * time) * 0.65 + sin(2 * .pi * 2637 * time) * 0.35
        samples[beep * rate / 5 + at] = Int16(wave * edge * 31_000)
      }
    }
    var data = Data()
    func add<T: FixedWidthInteger>(_ number: T) { withUnsafeBytes(of: number.littleEndian) { data.append(contentsOf: $0) } }
    let size = samples.count * 2
    data.append(contentsOf: "RIFF".utf8); add(UInt32(36 + size)); data.append(contentsOf: "WAVEfmt ".utf8)
    add(UInt32(16)); add(UInt16(1)); add(UInt16(1)); add(UInt32(rate)); add(UInt32(rate * 2)); add(UInt16(2)); add(UInt16(16))
    data.append(contentsOf: "data".utf8); add(UInt32(size))
    samples.forEach { add($0) }
    return data
  }()
}
