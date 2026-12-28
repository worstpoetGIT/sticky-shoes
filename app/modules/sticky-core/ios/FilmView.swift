import AVFoundation
import ExpoModulesCore

/// Films what is inside of it, as it moves on the screen, into a video of 9:16 without sound. The same as FilmView.kt.
final class FilmView: ExpoView {
  private static let size = CGSize(width: 1080, height: 1920)
  private static let perSecond = 30

  private var link: CADisplayLink?
  private var writer: AVAssetWriter?
  private var input: AVAssetWriterInput?
  private var frames: AVAssetWriterInputPixelBufferAdaptor?
  private var promise: Promise?
  private var began: CFTimeInterval = 0
  private var seconds: Double = 0

  func record(seconds: Double, name: String, promise: Promise) {
    guard self.promise == nil, bounds.width > 0, window != nil else { return promise.reject("ERR_FILM", "There is nothing to film yet.") }
    let address = FileManager.default.temporaryDirectory.appendingPathComponent("\(name).mp4")
    try? FileManager.default.removeItem(at: address)
    do {
      let writer = try AVAssetWriter(outputURL: address, fileType: .mp4)
      let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: Int(FilmView.size.width),
        AVVideoHeightKey: Int(FilmView.size.height),
        AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 4_000_000],
      ])
      input.expectsMediaDataInRealTime = true
      let frames = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: Int(FilmView.size.width),
        kCVPixelBufferHeightKey as String: Int(FilmView.size.height),
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
      ])
      writer.add(input)
      guard writer.startWriting() else { return promise.reject("ERR_FILM", writer.error?.localizedDescription ?? "The video could not be made.") }
      writer.startSession(atSourceTime: .zero)
      (self.writer, self.input, self.frames) = (writer, input, frames)
    } catch {
      return promise.reject("ERR_FILM", error.localizedDescription)
    }
    (self.promise, self.seconds, began) = (promise, seconds, 0)
    // Nothing is drawn while the app is not on the screen
    NotificationCenter.default.addObserver(self, selector: #selector(stop), name: UIApplication.didEnterBackgroundNotification, object: nil)
    let link = CADisplayLink(target: Beat(self), selector: #selector(Beat.tick))
    link.preferredFrameRateRange = CAFrameRateRange(minimum: 15, maximum: Float(FilmView.perSecond), preferred: Float(FilmView.perSecond))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  /// Never mind
  @objc func stop() {
    guard let promise = end() else { return }
    writer?.cancelWriting()
    clear()
    promise.reject("ERR_FILM", "The video was stopped. Keep the app open until it is ready.")
  }

  override func willMove(toWindow window: UIWindow?) {
    super.willMove(toWindow: window)
    if window == nil { stop() }
  }

  /// A display link holds on to its target, and the view should still be able to go
  @MainActor private final class Beat: NSObject {
    weak var view: FilmView?
    init(_ view: FilmView) { self.view = view }
    @objc func tick(_ link: CADisplayLink) {
      guard let view else { return link.invalidate() }
      view.frame(at: link.timestamp)
    }
  }

  private func frame(at now: CFTimeInterval) {
    if began == 0 { began = now }
    let at = now - began
    if at >= seconds { return finish() }
    guard let input, input.isReadyForMoreMediaData, let frames, let pool = frames.pixelBufferPool else { return }
    var made: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made)
    guard let buffer = made else { return }
    CVPixelBufferLockBaseAddress(buffer, [])
    if let context = CGContext(
      data: CVPixelBufferGetBaseAddress(buffer), width: Int(FilmView.size.width), height: Int(FilmView.size.height), bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
    ) {
      // UIKit counts from the top
      context.translateBy(x: 0, y: FilmView.size.height)
      context.scaleBy(x: FilmView.size.width / bounds.width, y: -FilmView.size.height / bounds.height)
      UIGraphicsPushContext(context)
      drawHierarchy(in: bounds, afterScreenUpdates: false)
      UIGraphicsPopContext()
    }
    CVPixelBufferUnlockBaseAddress(buffer, [])
    frames.append(buffer, withPresentationTime: CMTime(seconds: at, preferredTimescale: 600))
  }

  private func finish() {
    guard let promise = end(), let writer else { return }
    input?.markAsFinished()
    clear()
    writer.finishWriting {
      if writer.status == .completed {
        promise.resolve(writer.outputURL.absoluteString)
      } else {
        promise.reject("ERR_FILM", writer.error?.localizedDescription ?? "The video could not be made.")
      }
    }
  }

  /// No more frames. Who waits for the video, if anyone.
  private func end() -> Promise? {
    link?.invalidate()
    link = nil
    NotificationCenter.default.removeObserver(self, name: UIApplication.didEnterBackgroundNotification, object: nil)
    defer { promise = nil }
    return promise
  }

  private func clear() { (writer, input, frames) = (nil, nil, nil) }
}
