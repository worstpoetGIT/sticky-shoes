import AVFoundation

/// The sound of the opening: nothing in silent mode, and whatever else plays goes on
final class Sounds {
  static let shared = Sounds()
  private var player: AVAudioPlayer?

  func load(_ address: String) {
    guard !Ringer.shared.rings, let url = URL(string: address) else { return }
    // Before the player, which wakes the sound of the phone
    try? AVAudioSession.sharedInstance().setCategory(.ambient)
    player = try? AVAudioPlayer(contentsOf: url)
    player?.prepareToPlay()
  }

  func play() {
    guard !Ringer.shared.rings else { return }
    player?.play()
  }

  func stop() {
    guard let ending = player else { return }
    player = nil
    ending.setVolume(0, fadeDuration: 0.12)
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { ending.stop() }
  }
}
