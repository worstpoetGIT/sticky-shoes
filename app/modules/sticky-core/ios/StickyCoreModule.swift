import ActivityKit
import ExpoModulesCore
import UIKit
import WidgetKit

public class StickyCoreModule: Module {
  private var taps: [NSObjectProtocol] = []

  public func definition() -> ModuleDefinition {
    Name("StickyCore")
    Events("wake", "live", "drink")

    OnCreate {
      DispatchQueue.main.async { [weak self] in
        Alarm.shared.onWake = { why in self?.sendEvent("wake", ["why": why]) }
      }
      self.taps = [(LiveCommand.posted, "live"), (WidgetStore.tapped, "drink")].map { name, event in
        NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in self?.sendEvent(event) }
      }
    }

    OnDestroy {
      self.taps.forEach { NotificationCenter.default.removeObserver($0) }
    }

    Function("call") { (request: String) -> String in
      let answer = sticky_call(request)
      defer { sticky_free(answer) }
      return String(cString: answer)
    }

    AsyncFunction("stayAwake") { Alarm.shared.stayAwake() }.runOnQueue(.main)
    AsyncFunction("maySleep") { Alarm.shared.maySleep() }.runOnQueue(.main)
    AsyncFunction("keepScreenOn") { (on: Bool) in UIApplication.shared.isIdleTimerDisabled = on }.runOnQueue(.main)
    AsyncFunction("wakeIn") { (watch: String, seconds: Double) in
      Alarm.shared.set(watch: watch, seconds: seconds)
    }.runOnQueue(.main)
    AsyncFunction("cancelWake") { Alarm.shared.cancel() }.runOnQueue(.main)

    AsyncFunction("liveStart") { (name: String, symbol: String, state: LiveState) in
      try await Live.start(name: name, symbol: symbol, state: state)
    }
    AsyncFunction("liveUpdate") { (state: LiveState) in await Live.update(state) }
    AsyncFunction("liveEnd") { await Live.end(nil) }
    Function("liveAllowed") { () -> Bool in ActivityAuthorizationInfo().areActivitiesEnabled }
    Function("liveCommands") { () -> [[String: Any]] in LiveCommand.take() }
    /// False without an App Group: the widgets stay empty then
    Function("widgetShow") { (text: String?, took: [String]) -> Bool in
      WidgetStore.save(text, took: took)
      for kind in ["today", "water"] { WidgetCenter.shared.reloadTimelines(ofKind: kind) }
      return WidgetStore.shared != nil
    }
    Function("widgetDrinks") { () -> [[String: Any]] in
      WidgetStore.drinks().map { ["id": $0.id, "ml": $0.ml, "time": $0.time] }
    }
    AsyncFunction("findPlaces") { (typed: String, near: [Double]?) -> [FoundPlace] in
      try await findPlaces(typed, near: near)
    }
  }
}
