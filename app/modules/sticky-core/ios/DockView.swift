import ExpoModulesCore

/// Empty before iOS 26: the app shows its own footer there
final class DockView: ExpoView {
  let onChoose = EventDispatcher()
  private var dock: UIView?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = false
    guard #available(iOS 26.0, *) else { return }
    let dock = Dock()
    dock.onChoose = { [weak self] index in self?.onChoose(["index": index]) }
    addSubview(dock)
    self.dock = dock
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    dock?.frame = bounds
  }

  func choose(_ index: Int) {
    if #available(iOS 26.0, *) { (dock as? Dock)?.choose(index) }
  }
}
