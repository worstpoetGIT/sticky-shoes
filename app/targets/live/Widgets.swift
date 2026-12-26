import AppIntents
import SwiftUI
import WidgetKit

struct Moment: TimelineEntry {
  let date: Date
  let shown: WidgetStore.Shown?
}

/// The app says when something changed. By itself a widget only has to start again at midnight.
struct Moments: TimelineProvider {
  var water = false

  static let example = WidgetStore.Shown(
    day: WidgetStore.dayId(Date()), steps: 6467, metres: 6800, rings: [0.72, 0.9, 0.55],
    sleep: .init(minutes: 408, start: 1_790_000_400, end: 1_790_025_120, score: 82), drinks: [.init(id: "a", ml: 750, time: 1), .init(id: "b", ml: 750, time: 2)], goal: 3000, bottle: 750)

  func placeholder(in context: Context) -> Moment { Moment(date: Date(), shown: Moments.example) }

  func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
    let now = Date()
    completion(Moment(date: now, shown: WidgetStore.shown(at: now) ?? (context.isPreview ? Moments.example : nil)))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
    let now = Date()
    let next = Calendar.current.date(byAdding: .day, value: 1, to: Calendar.current.startOfDay(for: now)) ?? now.addingTimeInterval(86_400)
    if water { WidgetStore.drawn = WidgetStore.shown(at: now)?.drunk }
    completion(Timeline(entries: [now, next].map { Moment(date: $0, shown: WidgetStore.shown(at: $0)) }, policy: .after(min(next.addingTimeInterval(60), now.addingTimeInterval(3 * 3600)))))
  }
}

private extension Color {
  /// In the wide colours of the iPhone's screen, beyond what the web calls full red or full blue
  init(hex: UInt32) {
    self.init(.displayP3, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
  }
  /// The ordinary colours of the web
  init(web hex: UInt32) {
    self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
  }
  static let dim = Color(hex: 0xb4b4bd)
}

private extension View {
  func behind<Back: View>(@ViewBuilder _ back: () -> Back) -> some View { modifier(Behind(back: back())) }
}

/// iOS lightens the background it is given: black came out as dark grey. What the widget draws itself stays as it is,
/// so the background is drawn there too. Not on a tinted or clear home screen, where it would become a solid block.
private struct Behind<Back: View>: ViewModifier {
  @Environment(\.widgetRenderingMode) private var mode
  let back: Back

  @ViewBuilder func body(content: Content) -> some View {
    let whole = ZStack {
      if mode == .fullColor { back }
      content
    }
    if #available(iOS 17.0, *) { whole.containerBackground(for: .widget) { back } } else { whole.background(back) }
  }
}

private struct NoData: View {
  var body: some View {
    Text(WidgetStore.folder == nil ? "The signature of this app has no App Group, so widgets cannot show anything." : "Open Sticky Shoes once to fill this widget.")
      .font(Letters.regular.like(.footnote))
      .foregroundStyle(Color.dim)
      .multilineTextAlignment(.center)
      .padding(20)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

// MARK: Today

/// Open to the right, and all ending at the same distance from the edge. All sizes are parts of the widget's width.
private struct Arc: Shape {
  let radius: Double
  let part: Double

  func path(in rect: CGRect) -> Path {
    let open = asin(0.088 / radius) * 180 / .pi
    // Counted from the top, clockwise. SwiftUI counts from the right.
    let (from, to) = (180 - open, 360 + open)
    var path = Path()
    path.addArc(
      center: CGPoint(x: 0.862 * rect.width, y: rect.midY), radius: radius * rect.width,
      startAngle: .degrees(from - 90), endAngle: .degrees(from + (to - from) * min(max(part, 0), 1) - 90), clockwise: false)
    return path
  }
}

private struct ArcRings: View {
  let parts: [Double]
  let width: Double
  /// Flat and matte: up to the goal, on top of it beyond the goal, and the two for more than twice the goal. As in Rings.tsx, in the wide colours of the screen.
  private static let rings: [(radius: Double, shades: [Color], track: Color)] = [
    (0.2, [Color(hex: 0xb51319), Color(hex: 0xcc181d), Color(hex: 0xf02020), Color(hex: 0xff2e2e)], Color(web: 0x360d0f)),
    (0.147, [Color(web: 0x269926), Color(web: 0x2aad2a), Color(web: 0x2ed62e), Color(web: 0x33eb33)], Color(web: 0x0c2a0c)),
    (0.094, [Color(hex: 0x007dff), Color(hex: 0x008cff), Color(hex: 0x00a8ff), Color(hex: 0x00b8ff)], Color(web: 0x0a2142)),
  ]

  var body: some View {
    ZStack {
      ForEach(0..<3, id: \.self) { index in
        let ring = ArcRings.rings[index]
        let part = index < parts.count ? parts[index] : 0
        let line = StrokeStyle(lineWidth: 0.043 * width, lineCap: .round)
        // The same as laps() and Rings.tsx: a goal reached more than once goes round again on top
        let known = min(max(part, 0), 9)
        let whole = max(1, Int(known + 0.005))
        let rest = known - Double(whole)
        // Beyond twice the goal the whole ring is more vibrant, not only what lies on top
        let twice = whole > 2 || (whole == 2 && rest > 0.005)
        Arc(radius: ring.radius, part: 1).stroke(ring.track, style: line)
        if part > 0.005 {
          Arc(radius: ring.radius, part: min(known, 1)).stroke(ring.shades[twice ? (rest > 0.005 ? 2 : 3) : whole - 1], style: line).widgetAccentable()
          if rest > 0.005 {
            Arc(radius: ring.radius, part: rest).stroke(ring.shades[twice ? 3 : 1], style: line).widgetAccentable()
          }
        }
      }
    }
  }
}

private struct TodayView: View {
  let moment: Moment

  private func clock(_ time: Double) -> String {
    let parts = Calendar.current.dateComponents([.hour, .minute], from: Date(timeIntervalSince1970: time))
    return String(format: "%02d:%02d", parts.hour ?? 0, parts.minute ?? 0)
  }

  private func night(_ night: WidgetStore.Night) -> String {
    let times = "\(clock(night.start)) – \(clock(night.end))"
    return night.score.map { "\(times) · \($0) points" } ?? times
  }

  var body: some View {
    if let shown = moment.shown {
      GeometryReader { space in
        let w = space.size.width
        ZStack(alignment: .leading) {
          ArcRings(parts: shown.rings, width: w)
          VStack(alignment: .leading, spacing: 0) {
            Text(moment.date, format: .dateTime.weekday(.wide)).font(Letters.bold.size(0.055 * w))
            Text(moment.date, format: .dateTime.day().month(.wide)).font(Letters.regular.size(0.036 * w)).foregroundStyle(Color.dim)
            Spacer(minLength: 0)
            Text("Sleep").font(Letters.semibold.size(0.032 * w)).foregroundStyle(Color(hex: 0x9a6bff))
            Text(shown.sleep.map { "\($0.minutes / 60) h \($0.minutes % 60) min" } ?? "–").font(Letters.bold.size(0.055 * w))
            if let sleep = shown.sleep { Text(night(sleep)).font(Letters.regular.size(0.03 * w)).foregroundStyle(Color.dim) }
            Spacer(minLength: 0)
            Text("Steps").font(Letters.semibold.size(0.032 * w)).foregroundStyle(Color(hex: 0x1fff74))
            HStack(alignment: .firstTextBaseline, spacing: 0.012 * w) {
              Text(shown.steps.map { $0.formatted() } ?? "–").font(Letters.bold.size(0.055 * w))
              if let metres = shown.metres {
                Text("/ \(String(format: "%.2f", metres / 1000)) km").font(Letters.regular.size(0.036 * w)).foregroundStyle(Color.white)
              }
            }
          }
          .lineLimit(1)
          .minimumScaleFactor(0.7)
          .foregroundStyle(.white)
          .frame(width: 0.56 * w, alignment: .leading)
          .padding(.leading, 0.05 * w)
          .padding(.vertical, 0.04 * w)
        }
      }
    } else {
      NoData()
    }
  }
}

// MARK: Lock screen

/// Open at the bottom, as the arcs in our app. `part` of it, from the lower left over the top.
private struct Bow: Shape {
  /// Of the whole circle, how much is left open
  var gap = 0.25
  var part = 1.0

  func path(in rect: CGRect) -> Path {
    let from = 90 + 180 * gap
    var path = Path()
    path.addArc(
      center: CGPoint(x: rect.midX, y: rect.midY), radius: min(rect.width, rect.height) / 2,
      startAngle: .degrees(from), endAngle: .degrees(from + 360 * (1 - gap) * min(max(part, 0), 1)), clockwise: false)
    return path
  }
}

/// In one colour: iOS takes the colours of the wallpaper there
private struct LockRings: View {
  let parts: [Double]

  var body: some View {
    GeometryReader { space in
      let size = min(space.size.width, space.size.height)
      let line = 0.115 * size
      ZStack {
        ForEach(0..<3, id: \.self) { index in
          let part = index < parts.count ? parts[index] : 0
          let style = StrokeStyle(lineWidth: line, lineCap: .round)
          let across = size - line - Double(index) * 2 * 1.3 * line
          ZStack {
            Bow().stroke(.white.opacity(0.25), style: style)
            if part > 0.005 { Bow(part: part).stroke(.white, style: style).widgetAccentable() }
          }
          .frame(width: across, height: across)
        }
      }
      .frame(width: space.size.width, height: space.size.height)
    }
  }
}

private struct LockView: View {
  let moment: Moment
  let wide: Bool

  private func percent(_ index: Int) -> String {
    guard let rings = moment.shown?.rings, index < rings.count else { return "–" }
    return "\(Int((rings[index] * 100).rounded(.down)))%"
  }

  var body: some View {
    let rings = LockRings(parts: moment.shown?.rings ?? [])
    if wide {
      HStack(spacing: 10) {
        rings.aspectRatio(1, contentMode: .fit)
        VStack(alignment: .leading, spacing: 1) {
          ForEach(Array(["Move", "Exercise", "Stand"].enumerated()), id: \.offset) { index, name in
            HStack(spacing: 5) {
              Text(name).foregroundStyle(.secondary)
              Text(percent(index)).font(Letters.bold.size(14)).monospacedDigit()
            }
          }
        }
        .font(Letters.regular.size(14))
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        Spacer(minLength: 0)
      }
    } else {
      rings.accessibilityLabel("Move \(percent(0)), exercise \(percent(1)), stand \(percent(2))")
    }
  }
}

private struct TodayAnywhere: View {
  @Environment(\.widgetFamily) private var family
  let moment: Moment

  @ViewBuilder var body: some View {
    switch family {
    case .accessoryCircular: LockView(moment: moment, wide: false)
    case .accessoryRectangular: LockView(moment: moment, wide: true)
    default: TodayView(moment: moment)
    }
  }
}

struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "today", provider: Moments()) { TodayAnywhere(moment: $0).behind { Color.black } }
      .configurationDisplayName("Today")
      .description("Your rings, sleep, steps and distance.")
      .supportedFamilies([.systemMedium, .accessoryCircular, .accessoryRectangular])
      .contentMarginsDisabled()
  }
}

// MARK: Water

/// Full in the morning, empty when the goal is drunk. Clear glass and one colour of water. Drawn in the coordinates of bottle.svg, 256 by 420
private struct Bottle: View {
  let left: Double
  let width: Double

  var body: some View {
    let height = width * 420 / 256
    let level = (409 - 329 * min(max(left, 0), 1)) / 420 * height
    ZStack(alignment: .topLeading) {
      Color(web: 0x7079f8)
        .frame(width: width, height: max(0, height - level))
        .offset(y: level)
        .frame(width: width, height: height, alignment: .topLeading)
        .mask { Image("bottleInside").resizable() }
      Image("bottle").resizable().frame(width: width, height: height)
    }
    .frame(width: width, height: height)
  }
}

/// A glass with + or -, as on the watch
private struct Glass: View {
  var minus = false

  var body: some View {
    Canvas { context, size in
      context.scaleBy(x: size.width / 168, y: size.height / 96)
      var glass = Path()
      glass.move(to: CGPoint(x: 49, y: 27))
      glass.addLine(to: CGPoint(x: 83, y: 27))
      glass.addLine(to: CGPoint(x: 79, y: 66))
      glass.addQuadCurve(to: CGPoint(x: 74, y: 70), control: CGPoint(x: 78, y: 70))
      glass.addLine(to: CGPoint(x: 58, y: 70))
      glass.addQuadCurve(to: CGPoint(x: 53, y: 66), control: CGPoint(x: 54, y: 70))
      glass.closeSubpath()
      context.stroke(glass, with: .color(.white), style: StrokeStyle(lineWidth: 5, lineJoin: .round))
      var water = Path()
      water.move(to: CGPoint(x: 51, y: 42))
      water.addQuadCurve(to: CGPoint(x: 66, y: 42), control: CGPoint(x: 59, y: 37))
      water.addQuadCurve(to: CGPoint(x: 81, y: 42), control: CGPoint(x: 73, y: 47))
      water.addLine(to: CGPoint(x: 78, y: 68))
      water.addLine(to: CGPoint(x: 55, y: 68))
      water.closeSubpath()
      context.fill(water, with: .color(.white))
      context.fill(Path(ellipseIn: CGRect(x: 98, y: 32, width: 32, height: 32)), with: .color(.white))
      var sign = Path()
      if !minus {
        sign.move(to: CGPoint(x: 114, y: 40))
        sign.addLine(to: CGPoint(x: 114, y: 56))
      }
      sign.move(to: CGPoint(x: 106, y: 48))
      sign.addLine(to: CGPoint(x: 122, y: 48))
      context.stroke(sign, with: .color(Color(web: 0x26262b)), style: StrokeStyle(lineWidth: 4.5, lineCap: .round))
    }
    .background(Capsule().fill(.white.opacity(0.12)))
  }
}

private struct WaterView: View {
  let moment: Moment

  @ViewBuilder private func minus(any: Bool) -> some View {
    if #available(iOS 17.0, *) {
      Button(intent: UndoWater()) { Glass(minus: true) }.buttonStyle(.plain).opacity(any ? 1 : 0.4)
        .accessibilityLabel("Take back the last drink")
    }
  }

  @ViewBuilder private func plus(_ bottle: Int) -> some View {
    if #available(iOS 17.0, *) {
      Button(intent: LogWater()) { Glass() }.buttonStyle(.plain).accessibilityLabel("Log \(bottle) ml of water")
    } else {
      Glass()
    }
  }

  var body: some View {
    if let shown = moment.shown {
      GeometryReader { space in
        let w = space.size.width
        let part = shown.goal > 0 ? Double(shown.drunk) / Double(shown.goal) : 0
        ZStack {
          Bottle(left: 1 - part, width: 0.247 * w).position(x: 0.4685 * w, y: space.size.height / 2)

          VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 0) {
              Text(verbatim: "\(shown.bottle)").font(Letters.semibold.size(0.05 * w))
              Text("ml").font(Letters.semibold.size(0.033 * w))
            }
            Text("Water intake").font(Letters.regular.size(0.029 * w))
            VStack(spacing: 0.014 * w) {
              plus(shown.bottle).frame(width: 0.162 * w, height: 0.093 * w)
              minus(any: !shown.drinks.isEmpty).frame(width: 0.162 * w, height: 0.093 * w)
            }
            .padding(.top, 0.026 * w)
          }
          .padding(.leading, 0.046 * w)
          .padding(.bottom, 0.045 * w)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)

          VStack(alignment: .trailing, spacing: 0) {
            if shown.goal > 0 {
              Text(verbatim: "\(Int((part * 100).rounded(.down)))%").font(Letters.semibold.size(0.052 * w))
              Text("Completed").font(Letters.regular.size(0.029 * w))
            }
            Spacer(minLength: 0)
            Text(verbatim: "\(shown.drunk)").font(Letters.bold.size((shown.drunk > 999 ? 0.115 : 0.145) * w)).contentTransition(.numericText())
            Text("ml").font(Letters.semibold.size(0.048 * w))
          }
          .padding(.trailing, 0.062 * w)
          .padding(.top, 0.045 * w)
          .padding(.bottom, 0.035 * w)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
        }
        .lineLimit(1)
        .foregroundStyle(.white)
      }
    } else {
      NoData()
    }
  }
}

private struct Deep: View {
  var body: some View {
    EllipticalGradient(
      stops: [
        .init(color: Color(web: 0x301de2), location: 0), .init(color: Color(web: 0x2416b7), location: 0.35),
        .init(color: Color(web: 0x0f0951), location: 0.68), .init(color: .black, location: 1),
      ],
      center: UnitPoint(x: 0.72, y: 1), startRadiusFraction: 0, endRadiusFraction: 0.95)
    .background(Color.black)
  }
}

struct WaterWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "water", provider: Moments(water: true)) { WaterView(moment: $0).behind { Deep() } }
      .configurationDisplayName("Water")
      .description("Log a bottle with one tap.")
      .supportedFamilies([.systemMedium])
      .contentMarginsDisabled()
  }
}

// MARK: Weather

struct SkyMoment: TimelineEntry {
  let date: Date
  var place = ""
  var hour: WidgetStore.Sky.Hour?
}

/// The app writes a sentence for every hour, and the widget turns the pages by itself
struct Skies: TimelineProvider {
  static let example = WidgetStore.Sky.Hour(
    time: 0, now: "9°", degrees: 9, low: 5, high: 11, feels: "6°", sign: "rain", what: "rain", when: "next 2 hrs", wear: "rain jacket, jumper, hat", run: "better at 14:00", walk: "better at 14:00")

  private func moments(at now: Date) -> [SkyMoment] {
    guard let sky = WidgetStore.sky() else { return [] }
    return sky.hours.compactMap { hour in
      let start = Date(timeIntervalSince1970: hour.time)
      return start.addingTimeInterval(3600) > now ? SkyMoment(date: max(start, now), place: sky.place, hour: hour) : nil
    }
  }

  func placeholder(in context: Context) -> SkyMoment { SkyMoment(date: Date(), place: "Dublin", hour: Skies.example) }

  func getSnapshot(in context: Context, completion: @escaping (SkyMoment) -> Void) {
    let now = Date()
    completion(moments(at: now).first ?? (context.isPreview ? placeholder(in: context) : SkyMoment(date: now)))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<SkyMoment>) -> Void) {
    let now = Date()
    let all = moments(at: now)
    // After the last hour there is nothing to say: old weather is worse than none
    let end = all.last.map { $0.date.addingTimeInterval(3600) } ?? now
    completion(Timeline(entries: all + [SkyMoment(date: end)], policy: .after(max(end, now.addingTimeInterval(3 * 3600)))))
  }
}

/// On the lock screen: the temperature now, on the way from the lowest on the left to the highest on the right.
/// Drawn by ourselves: the two numbers stand between the ends of the arc and never in it. iOS cuts the widget to a circle,
/// so they may not stand lower.
private struct SkyDial: View {
  let hour: WidgetStore.Sky.Hour?

  private func whole(_ value: Double) -> String { "\(Int(value))".replacingOccurrences(of: "-", with: "−") }

  var body: some View {
    if let hour, let degrees = hour.degrees, let low = hour.low, let high = hour.high {
      GeometryReader { space in
        let size = min(space.size.width, space.size.height)
        let line = 0.1 * size
        let gap = 0.3
        let part = high > low ? min(max((degrees - low) / (high - low), 0), 1) : 0.5
        let angle = (90 + 180 * gap + 360 * (1 - gap) * part) * .pi / 180
        // The dot is a little wider than the arc
        let radius = (size - 1.2 * line) / 2
        ZStack {
          Bow(gap: gap).stroke(.white.opacity(0.35), style: StrokeStyle(lineWidth: line, lineCap: .round)).frame(width: 2 * radius, height: 2 * radius)
          // The dot stands free in the arc, so that it can be seen on every wallpaper
          Circle().frame(width: 1.75 * line, height: 1.75 * line).offset(x: radius * cos(angle), y: radius * sin(angle)).blendMode(.destinationOut)
          Circle().fill(.white).frame(width: 1.15 * line, height: 1.15 * line).offset(x: radius * cos(angle), y: radius * sin(angle)).widgetAccentable()
          Text(verbatim: hour.now).font(Letters.semibold.size(0.36 * size)).minimumScaleFactor(0.6).lineLimit(1).frame(width: 0.68 * size).offset(x: 0.02 * size, y: -0.02 * size)
          HStack(spacing: 0) {
            Text(verbatim: whole(low)).frame(maxWidth: .infinity)
            Text(verbatim: whole(high)).frame(maxWidth: .infinity)
          }
          .font(Letters.semibold.size(0.18 * size))
          .lineLimit(1)
          .minimumScaleFactor(0.7)
          .frame(width: 0.64 * size)
          .offset(y: 0.355 * size)
        }
        .compositingGroup()
        .foregroundStyle(.white)
        .frame(width: space.size.width, height: space.size.height)
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("\(hour.now), \(hour.what) \(hour.when). From \(whole(low)) to \(whole(high)) degrees today")
    } else {
      Image(systemName: "cloud").font(.title2).accessibilityLabel("Open Sticky Shoes once to see the weather")
    }
  }
}

/// One text: what matters is bright, the words around it are pale
private struct SkyView: View {
  @Environment(\.widgetFamily) private var family
  let moment: SkyMoment
  private static let ink = Color(web: 0xfcf6ed)

  private func bright(_ words: String) -> Text { Text(verbatim: words).foregroundColor(SkyView.ink) }
  private func pale(_ words: String) -> Text { Text(verbatim: words).foregroundColor(SkyView.ink.opacity(0.45)) }

  @ViewBuilder private func weather(_ hour: WidgetStore.Sky.Hour, _ size: Double) -> some View {
    bright(hour.now) + pale(" now")
    pale("in ") + bright(moment.place)
    if let feels = hour.feels { pale("feels ") + bright(feels) }
    HStack(alignment: .center, spacing: 0.22 * size) {
      Image("sky-\(hour.sign.replacingOccurrences(of: " ", with: "-"))")
        .renderingMode(.template)
        .resizable()
        .foregroundColor(SkyView.ink)
        .frame(width: 1.34 * size, height: 1.34 * size)
        .padding(.vertical, -0.12 * size)
        .accessibilityHidden(true)
      bright(hour.what) + pale(" \(hour.when)")
    }
  }

  private func small(_ hour: WidgetStore.Sky.Hour, _ size: Double) -> some View {
    VStack(alignment: .leading, spacing: 0.06 * size) {
      weather(hour, size)
      pale("wear ") + bright(hour.wear)
    }
    .font(Letters.semibold.size(size))
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func wide(_ hour: WidgetStore.Sky.Hour, _ size: Double) -> some View {
    HStack(alignment: .top, spacing: 0.9 * size) {
      VStack(alignment: .leading, spacing: 0.06 * size) { weather(hour, size) }
        .frame(maxWidth: .infinity, alignment: .leading)
      VStack(alignment: .leading, spacing: 0.06 * size) {
        pale("wear ") + bright(hour.wear)
        pale("run ") + bright(hour.run)
        pale("walk ") + bright(hour.walk)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .font(Letters.semibold.size(size))
  }

  var body: some View {
    if family == .accessoryCircular {
      SkyDial(hour: moment.hour)
    } else if let hour = moment.hour {
      GeometryReader { space in
        let w = space.size.width
        Group {
          // As big as all of it still fits
          if family == .systemMedium {
            ViewThatFits(in: .vertical) {
              wide(hour, 0.062 * w)
              wide(hour, 0.057 * w)
              wide(hour, 0.052 * w)
              wide(hour, 0.047 * w)
              wide(hour, 0.042 * w).minimumScaleFactor(0.7)
            }
            .padding(.horizontal, 0.055 * w)
          } else {
            ViewThatFits(in: .vertical) {
              small(hour, 0.122 * w)
              small(hour, 0.112 * w)
              small(hour, 0.103 * w)
              small(hour, 0.095 * w)
              small(hour, 0.087 * w)
              small(hour, 0.079 * w).minimumScaleFactor(0.7)
            }
            .padding(.leading, 0.115 * w)
            .padding(.trailing, 0.07 * w)
          }
        }
        .padding(.vertical, 0.09 * space.size.height)
        .frame(width: w, height: space.size.height)
      }
      .accessibilityElement(children: .combine)
    } else {
      NoData()
    }
  }
}

struct SkyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "weather", provider: Skies()) {
      SkyView(moment: $0).behind { Color.black }.widgetURL(URL(string: "stickyshoes://weather"))
    }
    .configurationDisplayName("Weather")
    .description("The weather, what to wear, and when to go out.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    .contentMarginsDisabled()
  }
}
