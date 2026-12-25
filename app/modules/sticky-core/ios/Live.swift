import ActivityKit
import ExpoModulesCore
import MapKit

/// How the session stands, as the app counts it
struct LiveState: Record {
  @Field var paused = false
  /// Seconds since 1970
  @Field var clockFrom = 0.0
  @Field var seconds = 0.0
  @Field var metres: Double?
  @Field var toGo: Double?
  @Field var guide: String?
  @Field var sign: String?

  var content: ActivityContent<LiveAttributes.ContentState> {
    let state = LiveAttributes.ContentState(
      paused: paused, clockFrom: Date(timeIntervalSince1970: clockFrom), seconds: seconds, metres: metres, toGo: toGo,
      guide: guide, sign: sign)
    return ActivityContent(state: state, staleDate: nil)
  }
}

/// The card on the lock screen. A session goes on without it, when it is switched off in the settings of the phone.
enum Live {
  static func start(name: String, symbol: String, state: LiveState) async throws {
    await end(nil)
    _ = try Activity.request(attributes: LiveAttributes(name: name, symbol: symbol), content: state.content)
  }

  static func update(_ state: LiveState) async {
    for activity in Activity<LiveAttributes>.activities { await activity.update(state.content) }
  }

  static func end(_ state: LiveState?) async {
    for activity in Activity<LiveAttributes>.activities { await activity.end(state?.content, dismissalPolicy: .immediate) }
  }
}

struct FoundPlace: Record {
  @Field var name = ""
  @Field var area = ""
  @Field var lat = 0.0
  @Field var lon = 0.0
}

/// Apple's own search, for addresses and Eircodes: OpenStreetMap does not have those
@MainActor
func findPlaces(_ typed: String, near: [Double]?) async throws -> [FoundPlace] {
  let request = MKLocalSearch.Request()
  request.naturalLanguageQuery = typed
  request.resultTypes = [.address, .pointOfInterest]
  if let near, near.count == 2 {
    request.region = MKCoordinateRegion(
      center: CLLocationCoordinate2D(latitude: near[0], longitude: near[1]), latitudinalMeters: 60_000, longitudinalMeters: 60_000)
  }
  let answer = try await MKLocalSearch(request: request).start()
  return answer.mapItems.prefix(6).map { item in
    let place = FoundPlace()
    place.name = item.name ?? typed
    place.area = [item.placemark.locality, item.placemark.postalCode].compactMap { $0 }.joined(separator: ", ")
    place.lat = item.placemark.coordinate.latitude
    place.lon = item.placemark.coordinate.longitude
    return place
  }
}
