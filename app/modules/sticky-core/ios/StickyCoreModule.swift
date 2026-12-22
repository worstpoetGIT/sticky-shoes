import ExpoModulesCore

public class StickyCoreModule: Module {
  private var taps: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("StickyCore")
    Events("wake", "live")

    OnCreate {
      DispatchQueue.main.async { [weak self] in
        Alarm.shared.onWake = { why in self?.sendEvent("wake", ["why": why]) }
      }
      self.taps = NotificationCenter.default.addObserver(forName: LiveCommand.posted, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("live")
      }
    }

    OnDestroy {
      if let taps = self.taps { NotificationCenter.default.removeObserver(taps) }
    }

    Function("call") { (request: String) -> String in
      let answer = sticky_call(request)
      defer { sticky_free(answer) }
      return String(cString: answer)
    }

    AsyncFunction("stayAwake") { Alarm.shared.stayAwake() }.runOnQueue(.main)
    AsyncFunction("maySleep") { Alarm.shared.maySleep() }.runOnQueue(.main)
    AsyncFunction("wakeIn") { (watch: String, seconds: Double) in
      Alarm.shared.set(watch: watch, seconds: seconds)
    }.runOnQueue(.main)
    AsyncFunction("cancelWake") { Alarm.shared.cancel() }.runOnQueue(.main)

    AsyncFunction("liveStart") { (name: String, symbol: String, state: LiveState) in
      try await Live.start(name: name, symbol: symbol, state: state)
    }
    AsyncFunction("liveUpdate") { (state: LiveState) in await Live.update(state) }
    AsyncFunction("liveEnd") { await Live.end(nil) }
    Function("liveCommands") { () -> [[String: Any]] in LiveCommand.take() }
    AsyncFunction("findPlaces") { (typed: String, near: [Double]?) -> [FoundPlace] in
      try await findPlaces(typed, near: near)
    }
  }
}
