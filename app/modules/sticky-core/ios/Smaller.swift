import ImageIO
import UIKit

/// A photo of any kind an iPhone can read, made small and upright. It is drawn anew, so the place and the time it was taken are gone.
enum Smaller {
  static func jpeg(_ address: String, longest: Double) throws -> String {
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: longest,
    ]
    guard let url = URL(string: address), let source = CGImageSourceCreateWithURL(url as CFURL, nil),
      let small = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary), let data = UIImage(cgImage: small).jpegData(compressionQuality: 0.75)
    else { throw NSError(domain: "Smaller", code: 1, userInfo: [NSLocalizedDescriptionKey: "That photo cannot be read."]) }
    return data.base64EncodedString()
  }
}
