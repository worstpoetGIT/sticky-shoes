import CoreMotion

/// What the iPhone counted, minute by minute. It keeps the last seven days.
enum Steps {
  private static let meter = CMPedometer()

  private static func between(_ from: Double, _ to: Double) async throws -> (steps: Int, metres: Double) {
    try await withCheckedThrowingContinuation { answer in
      meter.queryPedometerData(from: Date(timeIntervalSince1970: from), to: Date(timeIntervalSince1970: to)) { data, error in
        if let data {
          answer.resume(returning: (data.numberOfSteps.intValue, data.distance?.doubleValue ?? 0))
        } else {
          answer.resume(throwing: error ?? NSError(domain: CMErrorDomain, code: 0))
        }
      }
    }
  }

  /// `steps` and `metres` of all of it, and [second, steps, metres] of every minute that has any.
  /// An hour without steps is asked for once, not sixty times.
  static func counted(from: Double, to: Double) async throws -> [String: Any] {
    guard CMPedometer.isStepCountingAvailable() else { return ["steps": 0, "metres": 0, "minutes": [[Double]]()] }
    let whole = try await between(from, to)
    var minutes: [[Double]] = []
    func look(_ start: Double, _ end: Double, _ pieces: [Double]) async throws {
      guard let long = pieces.first else { return }
      var at = start
      while at < end {
        let next = min(at + long, end)
        let found = try await between(at, next)
        if found.steps > 0 {
          if pieces.count == 1 { minutes.append([at, Double(found.steps), found.metres]) } else { try await look(at, next, Array(pieces.dropFirst())) }
        }
        at = next
      }
    }
    if whole.steps > 0 { try await look(from, to, [3600, 600, 60]) }
    return ["steps": whole.steps, "metres": whole.metres, "minutes": minutes]
  }
}
