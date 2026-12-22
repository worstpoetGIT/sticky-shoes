import ExpoModulesCore

public class StickyCoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StickyCore")

    Function("call") { (request: String) -> String in
      let answer = sticky_call(request)
      defer { sticky_free(answer) }
      return String(cString: answer)
    }
  }
}
