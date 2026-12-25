import UIKit

// The footer: Apple's own Liquid Glass lens, as in the tab bar of Apple Music, over our icons.
//
// Only UITabBar and UISegmentedControl have that lens, so this is a segmented control with everything of its own hidden.
// The way to do that is from FabBar, https://github.com/ryanashcraft/FabBar
// MIT License, Copyright (c) 2025 Ryan Ashcraft. Permission is hereby granted, free of charge, to any person obtaining a
// copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
// of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
// Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
// TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
// OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
// OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/// The same drawings as in src/icons.tsx
enum DockIcon: Int, CaseIterable {
  case rings, chart, food, target, gear

  static let names = ["Today", "History", "Food", "Goals", "Settings"]
  static let red = UIColor(red: 1.000, green: 0.176, blue: 0.176, alpha: 1)
  static let leaf = UIColor(red: 0.149, green: 0.600, blue: 0.149, alpha: 1)
  static let blue = UIColor(red: 0.078, green: 0.529, blue: 1.000, alpha: 1)
  static let gold = UIColor(red: 0.945, green: 0.769, blue: 0.212, alpha: 1)
  static let green = UIColor(red: 0.204, green: 0.878, blue: 0.478, alpha: 1)
  static let orange = UIColor(red: 1.000, green: 0.624, blue: 0.102, alpha: 1)

  /// In white, or in its colours
  func draw(in rect: CGRect, coloured: Bool) {
    guard let context = UIGraphicsGetCurrentContext() else { return }
    let side: CGFloat = self == .rings ? 32 : self == .target ? 282 : 24
    context.saveGState()
    context.translateBy(x: rect.minX, y: rect.minY)
    context.scaleBy(x: rect.width / side, y: rect.height / side)
    func line(_ path: UIBezierPath, _ colour: UIColor, _ width: CGFloat) {
      (coloured ? colour : .white).setStroke()
      path.lineWidth = width
      path.lineCapStyle = .round
      path.lineJoinStyle = .round
      path.stroke()
    }
    func through(_ points: [(CGFloat, CGFloat)]) -> UIBezierPath {
      let path = UIBezierPath()
      for (index, point) in points.enumerated() {
        let place = CGPoint(x: point.0, y: point.1)
        if index == 0 { path.move(to: place) } else { path.addLine(to: place) }
      }
      return path
    }
    switch self {
    case .rings:
      for (radius, colour) in [(12.6, DockIcon.red), (8.4, DockIcon.leaf), (4.2, DockIcon.blue)] {
        // Three quarters of a circle, open at the bottom
        line(UIBezierPath(arcCenter: CGPoint(x: 16, y: 16), radius: radius, startAngle: .pi * 0.75, endAngle: .pi * 2.25, clockwise: true), colour, 2.9)
      }
    case .chart:
      for (x, y) in [(4.5, 17), (10, 14.5), (15.5, 15.5), (21, 11.5)] as [(CGFloat, CGFloat)] {
        line(through([(x, 20.5), (x, y)]), DockIcon.green, 3)
      }
      line(through([(3, 11.5), (9, 6.5), (13, 9.5), (20, 3.5)]), DockIcon.red, 2.2)
      line(through([(15.5, 3), (20.5, 3), (20.5, 8)]), DockIcon.red, 2.2)
    case .food:
      line(through([(7, 3), (7, 21)]), DockIcon.orange, 2.2)
      let fork = through([(4, 3), (4, 8)])
      fork.addArc(withCenter: CGPoint(x: 7, y: 8), radius: 3, startAngle: .pi, endAngle: 0, clockwise: false)
      fork.addLine(to: CGPoint(x: 10, y: 3))
      line(fork, DockIcon.orange, 2.2)
      let knife = through([(17, 21), (17, 14), (14, 14)])
      knife.addCurve(to: CGPoint(x: 17, y: 3), controlPoint1: CGPoint(x: 14, y: 8), controlPoint2: CGPoint(x: 15, y: 4))
      knife.close()
      line(knife, DockIcon.orange, 2.2)
    case .target:
      // It has more lines than the others, so it is a little bigger
      context.translateBy(x: 141, y: 141)
      context.scaleBy(x: 1.1, y: 1.1)
      context.translateBy(x: -175, y: -177)
      func oval(_ rx: CGFloat, _ ry: CGFloat) -> UIBezierPath {
        let path = UIBezierPath(ovalIn: CGRect(x: -rx, y: -ry, width: 2 * rx, height: 2 * ry))
        path.apply(CGAffineTransform(translationX: 181, y: 180).rotated(by: 4 * .pi / 180))
        return path
      }
      line(oval(60, 87), DockIcon.gold, 11)
      (coloured ? DockIcon.gold : .white).setFill()
      let ring = oval(43, 67)
      ring.append(oval(24, 42))
      ring.usesEvenOddFillRule = true
      ring.fill()
      oval(13, 22).fill()
      let rim = UIBezierPath()
      rim.move(to: CGPoint(x: 190, y: 93))
      rim.addCurve(to: CGPoint(x: 262, y: 180), controlPoint1: CGPoint(x: 234, y: 92), controlPoint2: CGPoint(x: 263, y: 128))
      rim.addCurve(to: CGPoint(x: 176, y: 267), controlPoint1: CGPoint(x: 261, y: 232), controlPoint2: CGPoint(x: 226, y: 268))
      line(rim, DockIcon.gold, 11)
      line(through([(178, 173), (58, 138)]), DockIcon.gold, 11)
      line(through([(90, 148), (82, 122), (48, 115), (58, 138), (40, 155), (70, 164), (90, 148)]), DockIcon.gold, 11)
      for leg in [[(150, 266), (140, 290)], [(199, 268), (209, 310)], [(232, 256), (248, 286)]] as [[(CGFloat, CGFloat)]] {
        line(through(leg), DockIcon.gold, 13)
      }
      let rays: [[(CGFloat, CGFloat)]] = [
        [(113, 62), (131, 81)], [(190, 42), (192, 68)], [(277, 61), (260, 81)],
        [(310, 120), (281, 127)], [(283, 187), (310, 191)], [(273, 242), (300, 259)],
      ]
      for ray in rays { line(through(ray), DockIcon.gold, 11) }
    case .gear:
      var points: [(CGFloat, CGFloat)] = []
      for tooth in 0..<8 {
        for (turn, radius) in [(-13, 7.6), (-8.5, 10.4), (8.5, 10.4), (13, 7.6)] as [(CGFloat, CGFloat)] {
          let angle = (CGFloat(tooth) * 45 + turn) * .pi / 180
          points.append((12 + radius * sin(angle), 12 - radius * cos(angle)))
        }
      }
      let teeth = through(points)
      teeth.close()
      line(teeth, DockIcon.blue, 2.2)
      line(UIBezierPath(ovalIn: CGRect(x: 8.8, y: 8.8, width: 6.4, height: 6.4)), DockIcon.blue, 2.2)
    }
    context.restoreGState()
  }
}

private final class DockIconView: UIView {
  private let icon: DockIcon
  private let coloured: Bool

  init(_ icon: DockIcon, coloured: Bool) {
    self.icon = icon
    self.coloured = coloured
    super.init(frame: CGRect(x: 0, y: 0, width: 36, height: 36))
    isOpaque = false
    isUserInteractionEnabled = false
    contentMode = .redraw
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError() }

  override func draw(_ rect: CGRect) { icon.draw(in: bounds.insetBy(dx: 3, dy: 3), coloured: coloured) }
}

/// Every icon is there twice: white, and in its colours. The coloured one shows only where the lens is.
@available(iOS 26.0, *)
private final class LensControl: UISegmentedControl {
  var onChoose: ((Int) -> Void)?
  private let white = DockIcon.allCases.map { DockIconView($0, coloured: false) }
  private let coloured = DockIcon.allCases.map { DockIconView($0, coloured: true) }
  private let tick = UISelectionFeedbackGenerator()
  private var link: CADisplayLink?
  private var seen = CGRect.null
  private var still = 0
  private weak var lens: UIView?
  /// Where it was before the finger came
  private var before: Int?

  /// Keeps the display link from keeping the control
  private final class Eye: NSObject {
    weak var control: LensControl?
    @objc func look(_ link: CADisplayLink) {
      if let control { control.follow() } else { link.invalidate() }
    }
  }

  convenience init() {
    self.init(items: DockIcon.names)
    selectedSegmentIndex = 0
    accessibilityTraits = .tabBar
    showsLargeContentViewer = false
    selectedSegmentTintColor = UIColor.white.withAlphaComponent(0.15)
    // Until the lens is found, or all would show their colours for a moment
    for icon in coloured { icon.layer.mask = CAShapeLayer() }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    for case let image as UIImageView in subviews { image.alpha = 0 }
    hideLabels(in: self)
    let segments = found("UISegment", in: self).sorted { $0.convert($0.bounds, to: self).minX < $1.convert($1.bounds, to: self).minX }
    if segments.count == white.count {
      for (index, segment) in segments.enumerated() {
        for icon in [white[index], coloured[index]] {
          if icon.superview !== segment { segment.addSubview(icon) }
          icon.center = CGPoint(x: segment.bounds.midX, y: segment.bounds.midY)
        }
      }
    }
    wake()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    link?.invalidate()
    link = nil
    guard window != nil else { return }
    let eye = Eye()
    eye.control = self
    link = CADisplayLink(target: eye, selector: #selector(Eye.look))
    link?.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
    link?.add(to: .main, forMode: .common)
  }

  override func didAddSubview(_ subview: UIView) {
    super.didAddSubview(subview)
    hideLabels(in: subview)
  }

  private func hideLabels(in view: UIView) {
    if view is UILabel { view.isHidden = true }
    view.subviews.forEach(hideLabels)
  }

  private func found(_ name: String, in view: UIView) -> [UIView] {
    view.subviews.flatMap { String(describing: type(of: $0)) == name ? [$0] : found(name, in: $0) }
  }

  private func wake() {
    still = 0
    link?.isPaused = false
  }

  private func follow() {
    if lens?.window == nil { lens = found("_UILiquidLensView", in: self).first }
    let own = layer.presentation() ?? layer
    var rect: CGRect
    if let lens {
      let shown = lens.layer.presentation() ?? lens.layer
      rect = own.convert(shown.bounds, from: shown)
    } else {
      // Not found, in an iOS that does it differently: the colours jump, everything else still works
      let width = bounds.width / CGFloat(max(1, numberOfSegments))
      rect = CGRect(x: width * CGFloat(max(0, selectedSegmentIndex)), y: 0, width: width, height: bounds.height)
    }
    if rect == seen {
      still += 1
      if still > 3 { link?.isPaused = true }
      return
    }
    still = 0
    seen = rect
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for (plain, bright) in zip(white, coloured) {
      let place = bright.layer.presentation() ?? bright.layer
      let mine = own.convert(place.bounds, from: place)
      let hole = UIBezierPath(roundedRect: rect.offsetBy(dx: -mine.minX, dy: -mine.minY), cornerRadius: rect.height / 2)
      let inside = bright.layer.mask as? CAShapeLayer ?? CAShapeLayer()
      inside.path = hole.cgPath
      bright.layer.mask = inside
      let outside = plain.layer.mask as? CAShapeLayer ?? CAShapeLayer()
      let all = UIBezierPath(rect: plain.bounds.insetBy(dx: -200, dy: -200))
      all.append(hole)
      outside.fillRule = .evenOdd
      outside.path = all.cgPath
      plain.layer.mask = outside
    }
    CATransaction.commit()
  }

  func choose(_ index: Int) {
    guard before == nil, index != selectedSegmentIndex, DockIcon.allCases.indices.contains(index) else { return }
    selectedSegmentIndex = index
    wake()
  }

  // By itself the lens only comes up when the chosen icon is dragged. It has to come to the finger, wherever that is.
  private func go(to touch: UITouch) {
    let width = bounds.width / CGFloat(max(1, numberOfSegments))
    let index = min(max(Int(touch.location(in: self).x / width), 0), numberOfSegments - 1)
    if selectedSegmentIndex != index {
      selectedSegmentIndex = index
      tick.selectionChanged()
    }
    wake()
  }

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let touch = touches.first {
      before = selectedSegmentIndex
      tick.prepare()
      go(to: touch)
    }
    super.touchesBegan(touches, with: event)
  }

  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let touch = touches.first { go(to: touch) }
    super.touchesMoved(touches, with: event)
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
    before = nil
    wake()
    // Also for the page that is open already: it closes what lies over it
    onChoose?(selectedSegmentIndex)
    super.touchesEnded(touches, with: event)
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let before { selectedSegmentIndex = before }
    before = nil
    wake()
    super.touchesCancelled(touches, with: event)
  }
}

@available(iOS 26.0, *)
final class Dock: UIView {
  enum Track: String { case none, clear, regular }

  var onChoose: ((Int) -> Void)? {
    get { control.onChoose }
    set { control.onChoose = newValue }
  }
  /// The glass that all icons lie on
  var track = Track.clear { didSet { if track != oldValue { showTrack() } } }
  /// How much #000000 is in the glass: 0 is plain glass, at 1 nothing shines through
  var black = 0.3 { didSet { if black != oldValue { showTrack() } } }
  private let control = LensControl()
  private let glass = UIVisualEffectView()

  override init(frame: CGRect) {
    super.init(frame: frame)
    overrideUserInterfaceStyle = .dark
    glass.cornerConfiguration = .capsule()
    addSubview(glass)
    showTrack()
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError() }

  private func showTrack() {
    control.removeFromSuperview()
    if track == .none {
      glass.effect = nil
      addSubview(control)
    } else {
      let effect = UIGlassEffect(style: track == .clear ? .clear : .regular)
      effect.isInteractive = true
      effect.tintColor = UIColor.black.withAlphaComponent(black)
      glass.effect = effect
      glass.contentView.addSubview(control)
    }
    setNeedsLayout()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    glass.frame = bounds
    control.frame = bounds.insetBy(dx: 4, dy: 4)
  }

  func choose(_ index: Int) { control.choose(index) }
}
