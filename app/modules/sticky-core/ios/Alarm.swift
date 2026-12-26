import BackgroundTasks
import CoreBluetooth
import ExpoModulesCore
import UIKit

/// Wakes the app some time (see auto.ts) after the last sync, also when it is closed. iOS has no timer for that, so there are two:
/// a connection to the watch that iOS only makes after a delay, and Apple's background refresh, at a moment iOS picks.
/// Everything here happens on the main queue.
final class Alarm: NSObject, CBCentralManagerDelegate {
  static let shared = Alarm()
  static let refresh = "com.stickyshoes.watch.refresh"
  private static let watchKey = "alarm.watch"

  var onWake: ((String) -> Void)?
  private var central: CBCentralManager?
  private var peripheral: CBPeripheral?
  private var due: Date?
  private var refreshTask: BGTask?
  private var awake = UIBackgroundTaskIdentifier.invalid

  /// Before the app has finished launching, or iOS refuses both
  func launch() {
    // In the background iOS would stop the app before the watch has heard of the drink
    NotificationCenter.default.addObserver(forName: Drinks.heard, object: nil, queue: .main) { [weak self] _ in
      self?.stayAwake()
    }
    BGTaskScheduler.shared.register(forTaskWithIdentifier: Alarm.refresh, using: .main) { [weak self] task in
      guard let self else { return task.setTaskCompleted(success: false) }
      self.refreshTask = task
      task.expirationHandler = { [weak self] in self?.maySleep() }
      self.wake("background refresh")
    }
    // iOS may have started the app for the watch. Never the first time: this asks for Bluetooth.
    if UserDefaults.standard.string(forKey: Alarm.watchKey) != nil { startCentral() }
  }

  func set(watch: String, seconds: Double) {
    UserDefaults.standard.set(watch, forKey: Alarm.watchKey)
    let request = BGAppRefreshTaskRequest(identifier: Alarm.refresh)
    request.earliestBeginDate = Date(timeIntervalSinceNow: seconds)
    try? BGTaskScheduler.shared.submit(request)

    letGo()
    due = Date(timeIntervalSinceNow: seconds)
    startCentral()
    connect()
  }

  /// Without a watch there is only the moment that iOS picks
  func refresh(seconds: Double) {
    let request = BGAppRefreshTaskRequest(identifier: Alarm.refresh)
    request.earliestBeginDate = Date(timeIntervalSinceNow: seconds)
    try? BGTaskScheduler.shared.submit(request)
  }

  func cancel() {
    UserDefaults.standard.removeObject(forKey: Alarm.watchKey)
    BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: Alarm.refresh)
    due = nil
    letGo()
  }

  func stayAwake() {
    guard awake == .invalid else { return }
    awake = UIApplication.shared.beginBackgroundTask(withName: "sync") { [weak self] in self?.maySleep() }
  }

  func maySleep() {
    refreshTask?.setTaskCompleted(success: true)
    refreshTask = nil
    guard awake != .invalid else { return }
    UIApplication.shared.endBackgroundTask(awake)
    awake = .invalid
  }

  private func startCentral() {
    guard central == nil else { return }
    central = CBCentralManager(delegate: self, queue: .main, options: [
      CBCentralManagerOptionRestoreIdentifierKey: "alarm",
      CBCentralManagerOptionShowPowerAlertKey: false,
    ])
  }

  private func connect() {
    guard let central, central.state == .poweredOn, let due,
      let id = UserDefaults.standard.string(forKey: Alarm.watchKey).flatMap(UUID.init(uuidString:)),
      let watch = central.retrievePeripherals(withIdentifiers: [id]).first
    else { return }
    peripheral = watch
    let wait = Int(due.timeIntervalSinceNow.rounded(.up))
    central.connect(watch, options: wait > 0 ? [CBConnectPeripheralOptionStartDelayKey: NSNumber(value: wait)] : nil)
  }

  private func letGo() {
    if let peripheral, central?.state == .poweredOn { central?.cancelPeripheralConnection(peripheral) }
    peripheral = nil
  }

  private func wake(_ why: String) {
    stayAwake()
    onWake?(why)
  }

  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    // Also after Bluetooth was off for a while, which makes iOS forget the connection
    if central.state == .poweredOn { connect() }
  }

  func centralManager(_ central: CBCentralManager, willRestoreState state: [String: Any]) {
    peripheral = (state[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral])?.first
  }

  func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
    due = nil
    wake("watch")
  }

  func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
    // Not trying again: with a refused delay that would never end
    onWake?("failed: \(error?.localizedDescription ?? "unknown")")
  }
}

public class AlarmSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    Alarm.shared.launch()
    return true
  }
}
