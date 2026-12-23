import XCTest

final class PreviewTests: XCTestCase {
  func testShow() {
    for track in ["regular", "clear", "none"] {
      let app = XCUIApplication()
      app.launchEnvironment["TRACK"] = track
      app.launch()
      sleep(1)
      let screen = app.windows.firstMatch
      let height = screen.frame.height
      func at(_ x: CGFloat) -> XCUICoordinate {
        screen.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: height - 34 - 31))
      }
      let icons: [CGFloat] = [53, 119, 185]
      at(icons[0]).press(forDuration: 0.6, thenDragTo: at(icons[1] - 30), withVelocity: 60, thenHoldForDuration: 1)
      at(icons[1]).press(forDuration: 0.4, thenDragTo: at(icons[2]), withVelocity: 60, thenHoldForDuration: 0.6)
      at(icons[0]).tap()
      sleep(1)
      at(icons[1]).tap()
      sleep(1)
      screen.swipeUp(velocity: .slow)
      sleep(1)
    }
  }
}
