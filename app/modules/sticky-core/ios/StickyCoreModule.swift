import ExpoModulesCore

public class StickyCoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StickyCore")
    Events("wake")

    OnCreate {
      DispatchQueue.main.async { [weak self] in
        Alarm.shared.onWake = { why in self?.sendEvent("wake", ["why": why]) }
      }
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
  }
}
