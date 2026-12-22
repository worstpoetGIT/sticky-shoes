import ActivityKit
import AppIntents
import Foundation

// iOS runs these inside the app itself, also when it is in the background. The card changes at once;
// the app hears of it a moment later and does the counting.

@available(iOS 17.0, *)
struct LivePause: LiveActivityIntent {
  static var title: LocalizedStringResource = "Pause"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    await press("pause") { $0.changed(paused: true, at: $1) }
    return .result()
  }
}

@available(iOS 17.0, *)
struct LiveResume: LiveActivityIntent {
  static var title: LocalizedStringResource = "Resume"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    await press("resume") { $0.changed(paused: false, at: $1) }
    return .result()
  }
}

@available(iOS 17.0, *)
struct LiveStop: LiveActivityIntent {
  static var title: LocalizedStringResource = "Stop"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    let now = Date()
    LiveCommand.send("stop", at: now)
    for activity in Activity<LiveAttributes>.activities {
      let last = ActivityContent(state: activity.content.state.changed(paused: true, at: now), staleDate: nil)
      await activity.end(last, dismissalPolicy: .after(now.addingTimeInterval(120)))
    }
    return .result()
  }
}

@available(iOS 17.0, *)
private func press(_ what: String, _ change: (LiveAttributes.ContentState, Date) -> LiveAttributes.ContentState) async {
  let now = Date()
  LiveCommand.send(what, at: now)
  for activity in Activity<LiveAttributes>.activities {
    await activity.update(ActivityContent(state: change(activity.content.state, now), staleDate: nil))
  }
}
