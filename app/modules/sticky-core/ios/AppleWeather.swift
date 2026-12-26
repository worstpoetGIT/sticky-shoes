import CoreLocation
import Foundation
import WeatherKit

/// The weather from Apple, as plain numbers. What becomes of them is in src/air/apple.ts, where the fields are called the same.
/// Only works when whoever signs the app is allowed to use WeatherKit: otherwise it throws, and the app asks elsewhere.
enum AppleWeather {
  private static func celsius(_ value: Measurement<UnitTemperature>) -> Double { value.converted(to: .celsius).value }
  private static func speed(_ value: Measurement<UnitSpeed>) -> Double { value.converted(to: .kilometersPerHour).value }
  private static func maybe(_ value: Double?) -> Any { value.map { $0 as Any } ?? NSNull() }

  private static func current(_ now: CurrentWeather) -> [String: Any] {
    var out: [String: Any] = [:]
    out["time"] = now.date.timeIntervalSince1970
    out["word"] = now.condition.rawValue
    out["day"] = now.isDaylight
    out["temperature"] = celsius(now.temperature)
    out["feels"] = celsius(now.apparentTemperature)
    out["humidity"] = now.humidity * 100
    out["dew"] = celsius(now.dewPoint)
    out["cover"] = now.cloudCover * 100
    out["uv"] = now.uvIndex.value
    out["wind"] = speed(now.wind.speed)
    out["gust"] = maybe(now.wind.gust.map(speed))
    out["from"] = now.wind.direction.converted(to: .degrees).value
    out["pressure"] = now.pressure.converted(to: .hectopascals).value
    out["visibility"] = now.visibility.converted(to: .meters).value
    // Metres a second of rain, as millimetres an hour
    let falls: Double = now.precipitationIntensity.converted(to: .metersPerSecond).value * 3_600_000
    out["mm"] = falls
    out["chance"] = falls > 0 ? 100 : 0
    return out
  }

  private static func spell(_ hour: HourWeather) -> [String: Any] {
    var out: [String: Any] = [:]
    out["time"] = hour.date.timeIntervalSince1970
    out["word"] = hour.condition.rawValue
    out["day"] = hour.isDaylight
    out["temperature"] = celsius(hour.temperature)
    out["feels"] = celsius(hour.apparentTemperature)
    out["humidity"] = hour.humidity * 100
    out["dew"] = celsius(hour.dewPoint)
    out["cover"] = hour.cloudCover * 100
    out["uv"] = hour.uvIndex.value
    out["wind"] = speed(hour.wind.speed)
    out["gust"] = maybe(hour.wind.gust.map(speed))
    out["from"] = hour.wind.direction.converted(to: .degrees).value
    out["pressure"] = hour.pressure.converted(to: .hectopascals).value
    out["visibility"] = hour.visibility.converted(to: .meters).value
    out["mm"] = hour.precipitationAmount.converted(to: .millimeters).value
    out["chance"] = (hour.precipitationChance * 100).rounded()
    return out
  }

  private static func whole(_ day: DayWeather) -> [String: Any] {
    var out: [String: Any] = [:]
    out["time"] = day.date.timeIntervalSince1970
    out["word"] = day.condition.rawValue
    out["high"] = celsius(day.highTemperature)
    out["low"] = celsius(day.lowTemperature)
    out["feels"] = NSNull()
    out["sunrise"] = maybe(day.sun.sunrise?.timeIntervalSince1970)
    out["sunset"] = maybe(day.sun.sunset?.timeIntervalSince1970)
    out["humidity"] = NSNull()
    out["cover"] = NSNull()
    out["mm"] = day.precipitationAmount.converted(to: .millimeters).value
    out["chance"] = (day.precipitationChance * 100).rounded()
    out["wind"] = speed(day.wind.speed)
    out["gust"] = maybe(day.wind.gust.map(speed))
    out["from"] = day.wind.direction.converted(to: .degrees).value
    out["uv"] = day.uvIndex.value
    return out
  }

  /// How much falls in every minute of the next hour. Apple does not know it everywhere.
  private static func piece(_ minute: MinuteWeather) -> [String: Any] {
    let start: Double = minute.date.timeIntervalSince1970
    let falls: Double = minute.precipitationIntensity.converted(to: .metersPerSecond).value * 60_000
    return ["from": start, "to": start + 60, "mm": falls, "chance": minute.precipitationChance * 100]
  }

  static func told(lat: Double, lon: Double) async throws -> String {
    let place = CLLocation(latitude: lat, longitude: lon)
    let service = WeatherService.shared
    let (now, minutes, hours, days) = try await service.weather(for: place, including: .current, .minute, .hourly, .daily)
    // The clock there. Apple does not say it, but the map knows.
    let found = try? await CLGeocoder().reverseGeocodeLocation(place)
    let zone: TimeZone = found?.first?.timeZone ?? .current
    let attribution = try? await service.attribution
    var out: [String: Any] = [:]
    out["offset"] = zone.secondsFromGMT(for: now.date)
    out["now"] = current(now)
    out["hours"] = hours.forecast.prefix(26).map(spell)
    out["days"] = days.forecast.map(whole)
    out["pieces"] = (minutes?.forecast ?? []).prefix(75).map(piece)
    out["legal"] = attribution?.legalPageURL.absoluteString ?? "https://weatherkit.apple.com/legal-attribution.html"
    let data = try JSONSerialization.data(withJSONObject: out)
    return String(decoding: data, as: UTF8.self)
  }
}
