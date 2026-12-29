import ExpoModulesCore
import UserNotifications

struct PlannedNotice: Record {
  @Field var id = ""
  /// What it is about: tells the app which page to open
  @Field var page = ""
  @Field var title = ""
  @Field var body = ""
  /// Seconds since 1970
  @Field var time = 0.0
}

/// Reminders that the app plans ahead. iOS shows them by itself. No server is part of it.
final class Notices: NSObject, UNUserNotificationCenterDelegate {
  static let shared = Notices()
  static let tapped = Notification.Name("notice.tapped")
  private static let mark = "plan."
  private static let trial = "plan.test"
  private static let gym = "gym"
  private static let skip = "skip"
  private static let skippedKey = "notices.skipped"
  /// The page of the one that was tapped, until the app asks for it: it may only be starting
  private var opened: String?

  /// "Not today" on the notification of a gym day, without opening the app
  func listen() {
    let center = UNUserNotificationCenter.current()
    center.delegate = self
    let skip = UNNotificationAction(identifier: Notices.skip, title: "Not today", options: [])
    center.setNotificationCategories([UNNotificationCategory(identifier: Notices.gym, actions: [skip], intentIdentifiers: [], options: [])])
  }

  /// The days on which it was tapped. Written down, because the app may be stopped before it has heard of it.
  var skipped: [String] {
    get { UserDefaults.standard.stringArray(forKey: Notices.skippedKey) ?? [] }
    set { UserDefaults.standard.set(newValue, forKey: Notices.skippedKey) }
  }

  func take() -> String? {
    defer { opened = nil }
    return opened
  }

  /// Takes the place of all that were planned before
  func plan(_ list: [PlannedNotice]) async throws {
    let center = UNUserNotificationCenter.current()
    let ids = Set(list.map { Notices.mark + $0.id })
    let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(Notices.mark) && $0 != Notices.trial && !ids.contains($0) }
    center.removePendingNotificationRequests(withIdentifiers: old)
    guard await center.notificationSettings().authorizationStatus == .authorized else { return }
    for one in list {
      let content = UNMutableNotificationContent()
      content.title = one.title
      content.body = one.body
      content.sound = .default
      content.threadIdentifier = one.page
      content.categoryIdentifier = one.page
      content.userInfo = ["page": one.page]
      let when = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: Date(timeIntervalSince1970: one.time))
      let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: false)
      try await center.add(UNNotificationRequest(identifier: Notices.mark + one.id, content: content, trigger: trigger))
    }
  }

  /// What iOS really has planned, and whether it would show them on the lock screen and at the top
  func waiting() async -> [String: Any] {
    let center = UNUserNotificationCenter.current()
    let settings = await center.notificationSettings()
    let list = await center.pendingNotificationRequests().compactMap { request -> [String: Any]? in
      guard request.identifier.hasPrefix(Notices.mark), let next = (request.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() else { return nil }
      return ["title": request.content.title, "time": next.timeIntervalSince1970]
    }
    return ["list": list, "quiet": settings.alertSetting == .disabled || settings.lockScreenSetting == .disabled]
  }

  /// One right now, to see whether they come. With the mark, so that it is shown while the app is open too.
  func test(title: String, body: String, seconds: Double) async throws {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, seconds), repeats: false)
    try await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Notices.trial, content: content, trigger: trigger))
  }

  static func allowed(_ done: @escaping (String) -> Void) {
    UNUserNotificationCenter.current().getNotificationSettings { settings in
      switch settings.authorizationStatus {
      case .notDetermined: done("ask")
      case .denied: done("no")
      default: done("yes")
      }
    }
  }

  // While the app is open only the reminders are shown: the search for the phone has its own page there
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler(notification.request.identifier.hasPrefix(Notices.mark) ? [.banner, .list, .sound] : [])
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let page = response.notification.request.content.userInfo["page"] as? String
    let action = response.actionIdentifier
    let id = response.notification.request.identifier
    DispatchQueue.main.async {
      if action == Notices.skip {
        self.skipped.append(String(id.dropFirst("\(Notices.mark)\(Notices.gym)-".count)))
        // The app sleeps: time to save it, and to tell the watch
        Alarm.shared.stayAwake()
        NotificationCenter.default.post(name: Notices.tapped, object: nil)
      } else if let page, action == UNNotificationDefaultActionIdentifier {
        self.opened = page
        // Whoever tapped it wants to see that, and not the opening
        Opening.shared.skip()
        NotificationCenter.default.post(name: Notices.tapped, object: nil)
      }
      completionHandler()
    }
  }
}

/// iOS tells about the tap that started the app only to someone who listens before the start is over
public final class NoticesAtStart: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    Notices.shared.listen()
    return true
  }
}
