import AudioToolbox
import Foundation

/// The sound of the opening, played like the sounds of iOS itself and not like music: with their volume, never in silent mode, with
/// nothing about it in the Control Center, and whatever else plays goes on.
final class Sounds {
  static let shared = Sounds()
  private var sound: SystemSoundID = 0

  func load(_ address: String) {
    stop()
    var made: SystemSoundID = 0
    guard let url = URL(string: address), AudioServicesCreateSystemSoundID(url as CFURL, &made) == kAudioServicesNoError else { return }
    sound = made
  }

  func play() {
    guard sound != 0, !Ringer.shared.rings else { return }
    AudioServicesPlaySystemSound(sound)
  }

  /// At once, also in the middle of it
  func stop() {
    guard sound != 0 else { return }
    AudioServicesDisposeSystemSoundID(sound)
    sound = 0
  }
}
