import ExpoModulesCore
import HealthKit

/// One entry for Apple Health, see src/health.ts. Times in seconds since 1970.
struct HealthEntry: Record {
  @Field var id: String = ""
  @Field var kind: String = ""
  @Field var from: Double = 0
  @Field var to: Double = 0
  @Field var value: Double = 0
  @Field var title: String = ""
  @Field var type: String = ""
  @Field var kcal: Double = 0
  @Field var metres: Double = 0
  @Field var protein: Double?
  @Field var fat: Double?
  @Field var carbs: Double?
  @Field var fibre: Double?
}
struct HealthGone: Record {
  @Field var id: String = ""
  @Field var kind: String = ""
}

/// Writes into Apple Health and reads nothing from it. Every entry carries a name and a version: a newer one takes the place of the older one.
enum Health {
  private static let store = HKHealthStore()

  private static func quantity(_ kind: String) -> (HKQuantityType, HKUnit)? {
    switch kind {
    case "water": return (HKQuantityType(.dietaryWater), .literUnit(with: .milli))
    case "weight": return (HKQuantityType(.bodyMass), .gramUnit(with: .kilo))
    default: return nil
    }
  }
  private static let food: [(name: String, type: HKQuantityType, unit: HKUnit)] = [
    ("kcal", HKQuantityType(.dietaryEnergyConsumed), .kilocalorie()), ("protein", HKQuantityType(.dietaryProtein), .gram()),
    ("fat", HKQuantityType(.dietaryFatTotal), .gram()), ("carbs", HKQuantityType(.dietaryCarbohydrates), .gram()), ("fibre", HKQuantityType(.dietaryFiber), .gram()),
  ]

  /// The iPhone tells its steps itself, so they are not among these
  private static let types: Set<HKSampleType> = {
    var all: Set<HKSampleType> = [HKObjectType.workoutType(), HKQuantityType(.dietaryWater), HKQuantityType(.bodyMass)]
    for one in food { all.insert(one.type) }
    return all
  }()

  static func available() -> Bool { HKHealthStore.isHealthDataAvailable() }
  /// True when at least one kind may be written. Throws when this copy of the app was signed without Apple Health.
  static func allow() async throws -> Bool {
    try await store.requestAuthorization(toShare: types, read: [])
    return types.contains { store.authorizationStatus(for: $0) == .sharingAuthorized }
  }

  private static func workout(_ type: String) -> HKWorkoutActivityType {
    switch type {
    case "outdoor_run", "indoor_run", "track_run", "trail_run": return .running
    case "outdoor_walk", "indoor_walk": return .walking
    case "outdoor_cycle", "indoor_cycle": return .cycling
    case "strength": return .traditionalStrengthTraining
    case "trail", "mountain_hike": return .hiking
    case "stairs": return .stairClimbing
    case "pool_swim", "open_swim": return .swimming
    case "skipping": return .jumpRope
    case "yoga": return .yoga
    case "pilates": return .pilates
    case "tennis": return .tennis
    case "table_tennis": return .tableTennis
    case "badminton": return .badminton
    case "ice_skating", "skating", "skateboarding": return .skatingSports
    default: return .other
    }
  }

  private static func samples(_ entry: HealthEntry, _ version: Double) -> [HKSample] {
    let (from, to) = (Date(timeIntervalSince1970: entry.from), Date(timeIntervalSince1970: entry.to))
    func known(_ name: String, _ more: [String: Any] = [:]) -> [String: Any] {
      more.merging([HKMetadataKeySyncIdentifier: name, HKMetadataKeySyncVersion: NSNumber(value: version)]) { $1 }
    }
    switch entry.kind {
    case "food":
      let values: [String: Double?] = ["kcal": entry.kcal, "protein": entry.protein, "fat": entry.fat, "carbs": entry.carbs, "fibre": entry.fibre]
      return food.compactMap { name, type, unit in
        guard let value = values[name] ?? nil else { return nil }
        return HKQuantitySample(type: type, quantity: HKQuantity(unit: unit, doubleValue: value), start: from, end: to, metadata: known("\(entry.id)/\(name)", [HKMetadataKeyFoodType: entry.title]))
      }
    case "workout":
      let way = entry.metres > 0 ? HKQuantity(unit: .meter(), doubleValue: entry.metres) : nil
      let burned = entry.kcal > 0 ? HKQuantity(unit: .kilocalorie(), doubleValue: entry.kcal) : nil
      return [HKWorkout(activityType: workout(entry.type), start: from, end: to, workoutEvents: nil, totalEnergyBurned: burned, totalDistance: way, metadata: known(entry.id, [HKMetadataKeyWorkoutBrandName: entry.title, HKMetadataKeyIndoorWorkout: entry.type.hasPrefix("indoor_")]))]
    default:
      guard let (type, unit) = quantity(entry.kind) else { return [] }
      return [HKQuantitySample(type: type, quantity: HKQuantity(unit: unit, doubleValue: entry.value), start: from, end: to, metadata: known(entry.id))]
    }
  }

  private static func allowed(_ type: HKSampleType) -> Bool { store.authorizationStatus(for: type) == .sharingAuthorized }

  /// What somebody turned off in Apple Health is left out, and the rest goes in
  static func write(_ entries: [HealthEntry], version: Double) async throws {
    let all = entries.flatMap { samples($0, version) }.filter { allowed($0.sampleType) }
    if !all.isEmpty { try await store.save(all) }
  }

  /// Only what our app wrote itself: Apple Health lets nobody delete the entries of others
  static func remove(_ gone: [HealthGone]) async throws {
    for (kind, list) in Dictionary(grouping: gone, by: \.kind) {
      let types: [HKSampleType] = kind == "food" ? food.map { $0.type } : kind == "workout" ? [HKObjectType.workoutType()] : [quantity(kind)?.0].compactMap { $0 }
      let names: [String] = list.flatMap { one in
        kind == "food" ? food.map { "\(one.id)/\($0.name)" } : [one.id]
      }
      let which = HKQuery.predicateForObjects(withMetadataKey: HKMetadataKeySyncIdentifier, allowedValues: names)
      for type in types where allowed(type) { _ = try await store.deleteObjects(of: type, predicate: which) }
    }
  }
}
