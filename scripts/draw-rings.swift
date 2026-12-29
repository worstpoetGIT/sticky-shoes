// Lets the Mac draw some of the rings for the corner of the lock screen, and looks whether what is left of a ring is dimmer than what is done.
// draw-rings.swift <bundle with Assets.car> <picture to write>
import AppKit

let states = ["aaa", "bbb", "dcc", "iee", "jhh", "llh"]
let side = 240
guard let bundle = Bundle(path: CommandLine.arguments[1]) else { fatalError("no bundle") }
let sheet = NSBitmapImageRep(
  bitmapDataPlanes: nil, pixelsWide: side * states.count, pixelsHigh: side, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
  colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: sheet)
NSColor.black.setFill()
NSRect(x: 0, y: 0, width: side * states.count, height: side).fill()
for (index, state) in states.enumerated() {
  let config = NSImage.SymbolConfiguration(pointSize: 140, weight: .regular).applying(.init(hierarchicalColor: .white))
  guard let image = bundle.image(forResource: "rings-\(state)")?.withSymbolConfiguration(config) else { fatalError("rings-\(state) is missing") }
  let size = image.size
  image.draw(in: NSRect(x: Double(index * side) + (Double(side) - size.width) / 2, y: (Double(side) - size.height) / 2, width: size.width, height: size.height))
}
NSGraphicsContext.restoreGraphicsState()
try! sheet.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[2]))

var bad = false
for (index, state) in states.enumerated() {
  var levels = [Int: Int]()
  for x in index * side..<(index + 1) * side {
    for y in 0..<side { levels[Int((sheet.colorAt(x: x, y: y)!.redComponent * 20).rounded()), default: 0] += 1 }
  }
  let bright = levels.filter { $0.key >= 19 }.values.reduce(0, +)
  let dim = levels.filter { (2...14).contains($0.key) }.values.reduce(0, +)
  let level = levels.filter { (1...14).contains($0.key) }.max { $0.value < $1.value }?.key ?? 0
  print("rings-\(state): bright \(bright), dim \(dim), mostly \(level * 5) %")
  // Nothing done has nothing bright, everything done next to nothing dim: only edges
  if state == "aaa" ? bright > 0 || dim < 1000 : state == "llh" ? dim > bright / 3 : bright < 100 || dim < 500 { bad = true }
}
print(bad ? "NOT as they should be" : "ok: what is left is dimmer than what is done")
exit(bad ? 1 : 0)
