import ActivityKit
import ExpoModulesCore
import UIKit
import WidgetKit

/// The widget is another program: what it says comes in here and goes on inside the app
enum Drinks {
  static let heard = Notification.Name("widget.drink")

  /// Once for the whole life of the app
  static func listen() { _ = listening }
  private static let listening: Void = {
    CFNotificationCenterAddObserver(
      CFNotificationCenterGetDarwinNotifyCenter(), nil,
      { _, _, _, _, _ in DispatchQueue.main.async { NotificationCenter.default.post(name: Drinks.heard, object: nil) } },
      WidgetStore.tapped as CFString, nil, .deliverImmediately)
  }()
}

public class StickyCoreModule: Module {
  private var taps: [NSObjectProtocol] = []

  public func definition() -> ModuleDefinition {
    Name("StickyCore")
    Events("wake", "live", "drink", "music", "notice", "opening")

    OnCreate {
      DispatchQueue.main.async { [weak self] in
        Alarm.shared.onWake = { why in self?.sendEvent("wake", ["why": why]) }
        Music.shared.onChange = { self?.sendEvent("music") }
      }
      self.taps = [(LiveCommand.posted, "live"), (Drinks.heard, "drink"), (Notices.tapped, "notice"), (Opening.over, "opening")].map { name, event in
        NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in self?.sendEvent(event) }
      }
      Drinks.listen()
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
    AsyncFunction("refreshIn") { (seconds: Double) in Alarm.shared.refresh(seconds: seconds) }.runOnQueue(.main)
    AsyncFunction("cancelWake") { Alarm.shared.cancel() }.runOnQueue(.main)

    AsyncFunction("liveStart") { (name: String, symbol: String, state: LiveState) in
      try await Live.start(name: name, symbol: symbol, state: state)
    }
    AsyncFunction("liveUpdate") { (state: LiveState) in await Live.update(state) }
    AsyncFunction("liveEnd") { await Live.end(nil) }
    Function("liveAllowed") { () -> Bool in ActivityAuthorizationInfo().areActivitiesEnabled }
    Function("liveCommands") { () -> [[String: Any]] in LiveCommand.take() }
    /// False without an App Group: the widgets stay empty then
    Function("widgetShow") { (text: String?, took: [String], kinds: [String]) -> Bool in
      WidgetStore.save(text, took: took)
      for kind in kinds { WidgetCenter.shared.reloadTimelines(ofKind: kind) }
      if kinds.contains("today"), #available(iOS 18.0, *) { ControlCenter.shared.reloadControls(ofKind: "rings") }
      return WidgetStore.folder != nil
    }
    Function("widgetDrawn") { () -> Int? in WidgetStore.drawn }
    Function("widgetTaps") { () -> [[String: Any]] in
      WidgetStore.taps().map { ["key": $0.key, "id": $0.drink.id, "ml": $0.drink.ml, "time": $0.drink.time, "gone": $0.gone] }
    }
    AsyncFunction("musicNow") { (promise: Promise) in
      Music.shared.now { promise.resolve($0) }
    }.runOnQueue(.main)
    AsyncFunction("musicPress") { (button: String) -> String in Music.shared.press(button) }.runOnQueue(.main)
    AsyncFunction("musicVolume") { (level: Int) -> String in Music.shared.volume(level) }.runOnQueue(.main)
    Function("musicAllowed") { () -> Bool in Music.allowed }
    AsyncFunction("musicAllow") { (promise: Promise) in
      Music.allow { promise.resolve($0) }
    }.runOnQueue(.main)
    AsyncFunction("ring") { () -> String in Ringer.shared.ring() }.runOnQueue(.main)
    AsyncFunction("quiet") { Ringer.shared.quiet() }.runOnQueue(.main)
    AsyncFunction("smaller") { (address: String, longest: Double) throws -> String in try Smaller.jpeg(address, longest: longest) }
    AsyncFunction("openingOn") { () -> Bool in Opening.shared.isOn }.runOnQueue(.main)
    AsyncFunction("openingReady") { Opening.shared.appReady() }.runOnQueue(.main)
    AsyncFunction("openingSkip") { Opening.shared.skip() }.runOnQueue(.main)
    AsyncFunction("noticesAllowed") { (promise: Promise) in Notices.allowed { promise.resolve($0) } }
    AsyncFunction("noticesAllow") { (promise: Promise) in Ringer.allow { promise.resolve($0) } }
    AsyncFunction("noticesWaiting") { () async -> [String: Any] in await Notices.shared.waiting() }
    AsyncFunction("noticeTest") { (title: String, body: String, seconds: Double) in try await Notices.shared.test(title: title, body: body, seconds: seconds) }
    AsyncFunction("noticesPlan") { (list: [PlannedNotice]) in try await Notices.shared.plan(list) }
    /// The page of the notification that was tapped, once
    /// Gym days with a tap on "Not today" that the app has not saved yet
    Function("noticesSkipped") { () -> [String] in Notices.shared.skipped }
    Function("noticesSaved") { (days: [String]) in Notices.shared.skipped.removeAll { days.contains($0) } }
    Function("noticeTapped") { () -> String? in Notices.shared.take() }
    View(DockView.self) {
      Events("onChoose")
      Prop("selected") { (view: DockView, index: Int) in view.choose(index) }
    }
    View(FilmView.self) {
      ViewName("Film")
      AsyncFunction("record") { (view: FilmView, seconds: Double, name: String, promise: Promise) in view.record(seconds: seconds, name: name, promise: promise) }
    }
    // The wrap, see Clips.swift
    Function("bundled") { (name: String) -> String? in Clip.bundled(name)?.absoluteString }
    Function("clipOpen") { (name: String, loops: Bool) throws -> Int in try Clip.open(name, loops: loops) }
    Function("clipTake") { (id: Int, most: Int) -> [Double] in Clip.at(id)?.take(most) ?? [] }
    Function("clipNext") { (id: Int) -> Double in Clip.at(id)?.next() ?? 0 }
    Function("clipClose") { (id: Int) in Clip.close(id) }
    Function("filmOpen") { (name: String, width: Int, height: Int, perSecond: Int) throws in
      WrapFilm.current?.cancel()
      WrapFilm.current = try WrapFilm(name: name, width: width, height: height, perSecond: perSecond)
    }
    Function("filmAdd") { (picture: Double, index: Int) throws in try WrapFilm.current?.add(picture, index: index) }
    AsyncFunction("filmDone") { () async throws -> String in
      guard let film = WrapFilm.current else { throw wrapProblem("There is no video.") }
      WrapFilm.current = nil
      return try await film.finish()
    }
    Function("filmStop") {
      WrapFilm.current?.cancel()
      WrapFilm.current = nil
    }
    AsyncFunction("stepsCounted") { (from: Double, to: Double) async throws -> [String: Any] in
      try await Steps.counted(from: from, to: to)
    }
    AsyncFunction("findPlaces") { (typed: String, near: [Double]?) -> [FoundPlace] in
      try await findPlaces(typed, near: near)
    }
  }
}
