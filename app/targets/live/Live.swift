import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// The corner of the lock screen came with iOS 18
@main
enum Start {
  static func main() {
    if #available(iOS 18.0, *) { LiveBundleWithControl.main() } else { LiveBundle.main() }
  }
}

struct LiveBundle: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    WaterWidget()
    SkyWidget()
    LiveSession()
  }
}

@available(iOS 18.0, *)
struct LiveBundleWithControl: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    WaterWidget()
    SkyWidget()
    LiveSession()
    RingsControl()
  }
}

private let blue = Color(red: 0.04, green: 0.52, blue: 1)
private typealias Shown = LiveAttributes.ContentState

private func km(_ metres: Double) -> String { String(format: "%.2f", metres / 1000) }

/// Runs by itself, so the app need not wake up every second for it
private struct Clock: View {
  let state: Shown

  var body: some View {
    Group {
      if state.paused {
        let whole = Int(state.seconds)
        Text(whole >= 3600
          ? String(format: "%d:%02d:%02d", whole / 3600, whole / 60 % 60, whole % 60)
          : String(format: "%d:%02d", whole / 60, whole % 60))
      } else {
        Text(timerInterval: state.clockFrom...Date.distantFuture, countsDown: false)
      }
    }
    .monospacedDigit()
  }
}

private struct Buttons: View {
  let state: Shown

  var body: some View {
    if #available(iOS 17.0, *) {
      HStack(spacing: 10) {
        if state.paused {
          Button(intent: LiveResume()) { label("Resume", "play.fill") }.tint(.green)
        } else {
          Button(intent: LivePause()) { label("Pause", "pause.fill") }.tint(.orange)
        }
        Button(intent: LiveStop()) { label("Stop", "stop.fill") }.tint(.red)
      }
      .buttonStyle(.bordered)
    }
  }

  private func label(_ text: String, _ symbol: String) -> some View {
    Label(text, systemImage: symbol).font(Letters.semibold.like(.subheadline)).frame(maxWidth: .infinity)
  }
}

private struct Distance: View {
  let state: Shown

  var body: some View {
    if let metres = state.metres {
      VStack(alignment: .trailing, spacing: 1) {
        Text("\(km(metres)) km").font(Letters.bold.like(.title2)).monospacedDigit()
        if let toGo = state.toGo {
          Text("\(km(toGo)) km to go").font(Letters.regular.like(.caption)).foregroundStyle(.secondary).monospacedDigit()
        }
      }
    }
  }
}

/// The next turn of a planned way
private struct Guide: View {
  let state: Shown

  var body: some View {
    if let guide = state.guide, !state.paused {
      HStack(spacing: 10) {
        if let sign = state.sign { Image(systemName: sign).font(.title2.weight(.bold)).foregroundStyle(blue) }
        Text(guide).font(Letters.bold.like(.title3)).lineLimit(1).minimumScaleFactor(0.6)
        Spacer(minLength: 0)
      }
    }
  }
}

struct LiveSession: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LiveAttributes.self) { context in
      VStack(spacing: 12) {
        HStack(alignment: .top) {
          VStack(alignment: .leading, spacing: 1) {
            Label(context.attributes.name, systemImage: context.attributes.symbol)
              .font(Letters.semibold.like(.caption))
              .foregroundStyle(blue)
            Clock(state: context.state).font(Letters.bold.like(.title))
            if context.state.paused { Text("Paused").font(Letters.regular.like(.caption)).foregroundStyle(.orange) }
          }
          Spacer()
          Distance(state: context.state)
        }
        Guide(state: context.state)
        Buttons(state: context.state)
      }
      .padding(16)
      .foregroundStyle(.white)
      .activityBackgroundTint(.black)
      .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          VStack(alignment: .leading) {
            Label(context.attributes.name, systemImage: context.attributes.symbol).font(Letters.semibold.like(.caption)).foregroundStyle(blue)
            Clock(state: context.state).font(Letters.bold.like(.title2))
          }
        }
        DynamicIslandExpandedRegion(.trailing) { Distance(state: context.state) }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(spacing: 10) {
            Guide(state: context.state)
            Buttons(state: context.state)
          }
        }
      } compactLeading: {
        Image(systemName: context.state.paused ? "pause.fill" : context.state.sign ?? context.attributes.symbol).foregroundStyle(blue)
      } compactTrailing: {
        // The clock takes all the room it can get
        Clock(state: context.state).frame(maxWidth: 52)
      } minimal: {
        Image(systemName: context.state.paused ? "pause.fill" : context.state.sign ?? context.attributes.symbol).foregroundStyle(blue)
      }
    }
  }
}
