import AVFoundation
import ExpoModulesCore

/// The figures of the wrap. Their pictures are unpacked ahead of time, off the main thread, and the wrap draws each into its slide at exactly
/// its moment. Nothing is played: there is no player and no sound.
final class Clip {
  private static var open: [Int: Clip] = [:]
  private static var count = 0
  private static let ahead = 6

  static func open(_ name: String, loops: Bool) throws -> Int {
    guard let address = bundled("wrap-\(name).mp4") else { throw wrapProblem("The picture of \(name) is missing.") }
    count += 1
    open[count] = Clip(address, loops: loops)
    return count
  }
  static func at(_ id: Int) -> Clip? { open[id] }
  static func close(_ id: Int) { open.removeValue(forKey: id)?.close() }

  /// Wherever CocoaPods put it
  static func bundled(_ name: String) -> URL? {
    let parts = name.split(separator: ".").map(String.init)
    return [Bundle.main, Bundle(for: Clip.self)].lazy.compactMap { $0.url(forResource: parts[0], withExtension: parts[1]) }.first
  }

  private let changed = NSCondition()
  private var ready: [CVPixelBuffer] = []
  private var closed = false
  private var over = false

  private init(_ address: URL, loops: Bool) {
    DispatchQueue(label: "wrap.clip", qos: .userInitiated).async { [self] in
      repeat { if !read(address) { break } } while loops && !stopped
      changed.lock()
      over = true
      changed.broadcast()
      changed.unlock()
    }
  }

  private var stopped: Bool {
    changed.lock()
    defer { changed.unlock() }
    return closed
  }

  /// All of it once. False when it could not be read or nobody wants it any more.
  private func read(_ address: URL) -> Bool {
    let asset = AVURLAsset(url: address)
    guard let track = asset.tracks(withMediaType: .video).first, let reader = try? AVAssetReader(asset: asset) else { return false }
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      // As they are in the file: less than half the memory of finished colours, which the graphics chip makes of them
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
      kCVPixelBufferMetalCompatibilityKey as String: true,
      kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
    ])
    output.alwaysCopiesSampleData = false
    guard reader.canAdd(output) else { return false }
    reader.add(output)
    guard reader.startReading() else { return false }
    while true {
      let more: Bool = autoreleasepool {
        guard let sample = output.copyNextSampleBuffer() else { return false }
        guard let picture = CMSampleBufferGetImageBuffer(sample) else { return true }
        changed.lock()
        defer { changed.unlock() }
        while ready.count >= Clip.ahead && !closed { changed.wait() }
        guard !closed else { return false }
        ready.append(picture)
        changed.broadcast()
        return true
      }
      if !more { break }
    }
    if stopped { reader.cancelReading() }
    return reader.status == .completed
  }

  /// Those that are there, the next one first. Whoever takes them gives each back with NativeBuffer.Release.
  func take(_ most: Int) -> [Double] {
    changed.lock()
    defer { changed.unlock() }
    let some = ready.prefix(max(0, most)).map(address)
    ready.removeFirst(some.count)
    changed.broadcast()
    return some
  }

  /// Addresses are far below the largest whole number that JavaScript can count to
  private func address(_ picture: CVPixelBuffer) -> Double { Double(UInt(bitPattern: Unmanaged.passRetained(picture).toOpaque())) }

  private func close() {
    changed.lock()
    closed = true
    ready.removeAll()
    changed.broadcast()
    changed.unlock()
  }
}

func wrapProblem(_ said: String) -> NSError { NSError(domain: "Wrap", code: 1, userInfo: [NSLocalizedDescriptionKey: said]) }
