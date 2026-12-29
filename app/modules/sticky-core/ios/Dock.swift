import UIKit

// The footer: Apple's own Liquid Glass lens, as in the tab bar of Apple Music, over our icons.
//
// Only UITabBar and UISegmentedControl have that lens, so this is a segmented control with everything of its own hidden.
// The way to do that is from FabBar, https://github.com/ryanashcraft/FabBar
// MIT License, Copyright (c) 2025 Ryan Ashcraft. Permission is hereby granted, free of charge, to any person obtaining a
// copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
// of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
// Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
// TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
// OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
// OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/// The same drawings as in src/icons.tsx
enum DockIcon: Int, CaseIterable {
  case rings, chart, weather, food, target, gear

  static let names = ["Today", "History", "Weather", "Food", "Goals", "Settings"]
  static let red = UIColor(red: 1.000, green: 0.176, blue: 0.176, alpha: 1)
  static let leaf = UIColor(red: 0.149, green: 0.600, blue: 0.149, alpha: 1)
  static let blue = UIColor(red: 0.078, green: 0.529, blue: 1.000, alpha: 1)
  static let gold = UIColor(red: 0.945, green: 0.769, blue: 0.212, alpha: 1)
  static let green = UIColor(red: 0.204, green: 0.878, blue: 0.478, alpha: 1)
  static let brown = UIColor(red: 0.682, green: 0.271, blue: 0.071, alpha: 1)
  static let ink = UIColor(red: 0.988, green: 0.965, blue: 0.929, alpha: 1)

  /// A hand with a dish under a dome, exactly as in the picture. icons.tsx has the same path: M, C and Z only, in points of 32.
  private static var dish: UIBezierPath {
    let path = UIBezierPath()
    var numbers: [CGFloat] = []
    var kind: Character = "M"
    func finish() {
      if kind == "M", numbers.count == 2 { path.move(to: CGPoint(x: numbers[0], y: numbers[1])) }
      if kind == "C", numbers.count == 6 {
        path.addCurve(to: CGPoint(x: numbers[4], y: numbers[5]), controlPoint1: CGPoint(x: numbers[0], y: numbers[1]), controlPoint2: CGPoint(x: numbers[2], y: numbers[3]))
      }
      if kind == "Z" { path.close() }
      numbers = []
    }
    var word = ""
    func number() {
      if let value = Double(word) { numbers.append(CGFloat(value)) }
      word = ""
    }
    for sign in dishPath {
      switch sign {
      case "M", "C", "Z":
        number()
        finish()
        kind = sign
      case " ": number()
      default: word.append(sign)
      }
    }
    number()
    finish()
    return path
  }
  private static let dishPath = """
    M14.76 0.62C14.74 0.62 14.71 0.66 14.68 0.71C14.60 0.80 14.57 0.80 14.48 0.74C14.42 0.69 14.35 0.69 14.21 0.76C14.15 0.79 14.07 0.82 14.04 0.82\
    C13.91 0.86 13.72 0.95 13.69 1.00C13.68 1.01 13.65 1.07 13.62 1.12C13.59 1.16 13.56 1.23 13.54 1.26C13.54 1.32 13.51 1.35 13.45 1.38\
    C13.38 1.41 13.38 1.41 13.39 1.50C13.39 1.56 13.39 1.60 13.36 1.65C13.33 1.71 13.33 1.76 13.35 1.85C13.36 1.91 13.36 1.92 13.35 1.98\
    C13.33 2.03 13.32 2.09 13.33 2.18C13.33 2.35 13.33 2.35 13.42 2.44C13.54 2.56 13.53 2.59 13.33 2.71C13.21 2.79 13.12 2.82 13.00 2.80\
    C12.86 2.80 12.80 2.82 12.74 2.89C12.66 2.98 12.60 3.00 12.28 2.95C12.22 2.95 12.19 2.95 12.12 3.00C12.07 3.02 11.98 3.05 11.93 3.06\
    C11.87 3.08 11.74 3.11 11.63 3.14C11.53 3.15 11.39 3.18 11.31 3.20C11.19 3.21 10.98 3.27 10.81 3.35C10.75 3.38 10.71 3.39 10.61 3.39\
    C10.51 3.39 10.51 3.39 10.37 3.47C10.22 3.56 10.10 3.61 9.90 3.65C9.72 3.71 9.51 3.82 9.13 4.05C8.93 4.15 8.75 4.27 8.69 4.30\
    C8.58 4.35 8.52 4.41 8.39 4.56C8.31 4.65 8.26 4.68 8.02 4.82C7.63 5.05 7.57 5.09 7.51 5.23C7.43 5.35 7.37 5.41 7.19 5.47C7.00 5.55 6.44 6.08 6.34 6.29\
    C6.25 6.46 6.20 6.50 6.06 6.58C5.96 6.63 5.93 6.67 5.85 6.81C5.82 6.85 5.72 6.97 5.59 7.10C5.34 7.35 5.20 7.55 4.93 8.05C4.73 8.42 4.73 8.42 4.65 8.43\
    C4.58 8.46 4.47 8.55 4.43 8.64C4.26 8.99 4.14 9.26 4.08 9.34C4.05 9.40 4.02 9.46 4.00 9.55C3.99 9.70 3.97 9.72 3.88 9.80\
    C3.74 9.92 3.59 10.30 3.56 10.57C3.56 10.71 3.55 10.72 3.49 10.83C3.46 10.89 3.42 10.98 3.41 11.01C3.39 11.04 3.36 11.15 3.32 11.22\
    C3.20 11.49 3.17 11.72 3.21 11.83C3.26 11.90 3.24 12.00 3.18 12.30C3.17 12.40 3.15 12.45 3.17 12.51C3.18 12.60 3.14 12.94 3.06 13.22\
    C3.02 13.41 3.02 13.44 3.03 13.59C3.03 13.82 3.09 14.27 3.11 14.38C3.18 14.67 3.20 14.67 2.48 14.62C2.35 14.62 2.30 14.62 2.24 14.63\
    C2.15 14.67 2.06 14.67 1.80 14.63C1.41 14.59 1.07 14.63 0.95 14.76C0.76 14.94 0.76 15.01 1.03 15.58C1.19 15.91 1.21 15.97 1.18 16.08\
    C1.04 16.56 2.21 17.50 3.08 17.58C3.17 17.58 3.29 17.61 3.33 17.61C3.61 17.68 3.59 17.68 3.77 17.68C3.93 17.67 3.96 17.67 4.06 17.70\
    C4.18 17.73 4.18 17.73 4.32 17.70C4.47 17.67 4.55 17.67 4.74 17.73C4.87 17.77 5.06 17.77 5.67 17.74C6.02 17.73 6.16 17.73 6.38 17.74\
    C6.63 17.76 6.70 17.76 6.85 17.74C7.43 17.67 7.64 17.67 7.73 17.77C7.79 17.84 7.87 17.85 8.11 17.82C8.40 17.79 8.40 17.81 8.34 18.02\
    C8.31 18.08 8.29 18.18 8.28 18.26C8.28 18.34 8.25 18.44 8.23 18.50C8.14 18.76 8.25 19.03 8.57 19.55C8.72 19.78 8.84 19.88 9.39 20.23\
    C9.63 20.40 9.75 20.49 9.95 20.64C10.07 20.73 10.27 20.84 10.33 20.84C10.40 20.84 10.68 21.05 11.02 21.37C11.13 21.48 11.25 21.57 11.28 21.58\
    C11.37 21.63 11.45 21.73 11.53 21.90C11.59 22.02 11.62 22.10 11.77 22.28C11.86 22.42 11.98 22.57 12.03 22.61C12.18 22.84 12.24 22.90 12.37 23.01\
    C12.54 23.13 12.59 23.19 12.65 23.37C12.71 23.51 12.72 23.52 12.81 23.63C12.94 23.74 13.13 24.01 13.21 24.16C13.25 24.25 13.47 24.53 13.57 24.65\
    C13.65 24.72 13.71 24.74 14.15 24.87C14.65 25.03 14.73 25.06 14.77 25.13C14.85 25.24 14.91 25.28 15.33 25.40C15.48 25.45 15.73 25.54 15.83 25.59\
    C16.00 25.66 16.08 25.68 16.18 25.69C16.35 25.71 16.38 25.72 16.44 25.81C16.52 25.89 16.73 26.00 16.97 26.07C17.06 26.10 17.17 26.13 17.21 26.16\
    C17.26 26.18 17.33 26.19 17.37 26.21C17.43 26.21 17.47 26.24 17.56 26.30C17.62 26.35 17.74 26.42 17.84 26.47C17.93 26.51 18.03 26.57 18.06 26.60\
    C18.14 26.65 18.23 26.69 18.49 26.80C18.62 26.85 18.65 26.86 18.72 26.82C18.78 26.79 19.12 26.85 19.35 26.94C19.38 26.95 19.46 26.95 19.52 26.95\
    C19.67 26.95 20.13 27.04 20.41 27.12C20.69 27.19 21.34 27.16 21.87 27.04C22.14 26.98 22.17 27.03 22.14 27.39C22.14 27.51 22.14 27.56 22.17 27.70\
    C22.23 27.89 22.23 27.95 22.17 28.00C22.11 28.07 22.11 28.10 22.14 28.27C22.14 28.36 22.16 28.50 22.16 28.58C22.16 28.67 22.16 28.73 22.19 28.76\
    C22.19 28.79 22.20 28.83 22.20 28.89C22.19 29.03 22.37 29.05 22.69 28.94C22.78 28.91 22.81 28.91 22.87 28.92C23.19 28.98 23.27 28.98 23.34 28.89\
    C23.39 28.86 23.43 28.83 23.46 28.83C23.49 28.82 23.58 28.80 23.66 28.77C23.80 28.74 23.80 28.74 23.92 28.76C24.04 28.77 24.05 28.77 24.15 28.74\
    C24.33 28.68 24.36 28.70 24.33 28.97C24.33 29.11 24.31 29.18 24.28 29.23C24.25 29.30 24.25 29.36 24.28 29.47C24.31 29.55 24.31 29.65 24.27 29.85\
    C24.25 29.97 24.25 30.23 24.28 30.44C24.30 30.58 24.30 31.06 24.28 31.18C24.24 31.43 24.25 31.43 24.89 31.43C25.94 31.40 26.28 31.31 26.45 30.99\
    C26.57 30.76 26.50 30.67 26.21 30.70C26.01 30.73 25.80 30.73 25.45 30.71C25.22 30.70 25.21 30.71 25.03 30.82C24.84 30.93 24.72 30.91 24.84 30.77\
    C24.92 30.67 24.98 30.43 24.96 30.09C24.96 29.96 24.96 29.91 25.00 29.88C25.03 29.80 25.06 29.59 25.04 29.50C25.04 29.44 25.04 29.41 25.09 29.35\
    C25.12 29.27 25.12 29.26 25.10 29.14C25.10 29.06 25.10 28.88 25.09 28.74C25.09 28.58 25.09 28.48 25.07 28.41C25.03 28.26 25.03 28.23 25.12 28.15\
    C25.19 28.07 25.19 28.03 25.13 27.86C25.09 27.76 25.07 27.70 25.10 27.62C25.15 27.51 25.15 27.26 25.10 27.18C25.06 27.12 25.06 27.07 25.10 26.89\
    C25.13 26.72 25.13 26.63 25.12 26.53C25.10 26.48 25.10 26.45 25.13 26.38C25.18 26.24 25.18 26.22 25.15 26.13C25.10 26.07 25.10 26.06 25.12 25.98\
    C25.12 25.92 25.12 25.89 25.09 25.83C25.06 25.75 25.06 25.74 25.07 25.68C25.09 25.65 25.09 25.57 25.07 25.45C25.07 25.34 25.07 25.27 25.09 25.21\
    C25.12 25.10 25.13 24.81 25.13 24.63C25.13 24.56 25.15 24.43 25.16 24.37C25.18 24.28 25.18 24.25 25.16 24.09C25.15 23.98 25.13 23.84 25.13 23.77\
    C25.13 23.65 25.13 23.63 25.09 23.55C25.04 23.49 25.04 23.48 25.04 23.34C25.04 23.19 25.04 23.19 25.16 23.17C25.21 23.17 25.28 23.14 25.33 23.11\
    C25.42 23.08 25.42 23.08 25.48 23.10C25.53 23.11 25.60 23.11 25.71 23.11C25.80 23.11 25.91 23.11 25.95 23.13C26.03 23.14 26.48 23.11 26.77 23.08\
    C27.21 23.02 27.27 23.02 27.38 23.11C27.44 23.16 27.45 23.17 27.62 23.13C27.70 23.13 27.79 23.11 27.85 23.11C27.91 23.11 28.01 23.10 28.07 23.08\
    C28.32 23.04 28.67 23.04 28.76 23.10C28.86 23.17 29.00 23.17 29.15 23.10C29.24 23.07 29.24 23.07 29.39 23.08C29.73 23.13 29.74 23.13 29.83 23.05\
    C29.91 22.98 29.96 22.96 30.05 22.96C30.06 22.96 30.14 22.95 30.20 22.92C30.32 22.89 30.33 22.89 30.62 22.92C30.81 22.93 31.26 22.72 31.26 22.61\
    C31.26 22.48 31.06 22.42 30.50 22.33C30.03 22.25 29.99 22.25 29.80 22.31C29.49 22.40 29.23 22.40 28.42 22.33C27.86 22.28 25.72 22.30 25.45 22.34\
    C25.37 22.36 25.24 22.37 24.93 22.37C24.71 22.37 24.48 22.37 24.42 22.37C24.36 22.37 24.28 22.39 24.22 22.40C24.16 22.42 24.05 22.42 23.95 22.42\
    C23.86 22.43 23.74 22.43 23.69 22.45C23.58 22.48 23.54 22.46 23.49 22.40C23.45 22.33 23.37 22.33 23.25 22.39C23.16 22.42 23.08 22.43 23.04 22.40\
    C22.99 22.37 22.60 22.36 22.25 22.37C22.04 22.39 22.02 22.37 21.81 22.22C21.58 22.07 21.42 21.84 21.37 21.64C21.35 21.60 21.29 21.46 21.25 21.35\
    C21.04 20.88 20.96 20.60 20.84 19.91C20.75 19.34 20.76 19.20 20.96 18.75C21.10 18.46 21.11 18.38 21.10 18.02C21.10 17.64 20.99 17.68 21.81 17.68\
    C22.49 17.67 22.49 17.67 22.63 17.62C22.83 17.56 22.96 17.56 23.16 17.62C23.30 17.65 23.33 17.65 23.55 17.62C23.68 17.59 24.15 17.61 24.19 17.62\
    C24.21 17.64 24.28 17.64 24.39 17.64C24.59 17.64 24.69 17.64 25.48 17.58C25.97 17.53 26.03 17.53 26.09 17.58C26.25 17.73 26.69 17.64 27.35 17.32\
    C27.65 17.18 27.68 17.15 27.86 16.93C27.92 16.86 27.95 16.83 28.03 16.80C28.32 16.71 28.67 16.14 28.67 15.76C28.68 15.65 28.68 15.59 28.74 15.44\
    C28.82 15.23 28.83 14.95 28.79 14.88C28.62 14.63 27.95 14.51 27.76 14.70C27.68 14.76 27.63 14.77 27.29 14.79C27.04 14.79 26.95 14.80 26.89 14.82\
    C26.79 14.85 26.69 14.86 26.66 14.82C26.63 14.79 26.63 14.79 26.66 14.70C26.72 14.51 26.77 14.29 26.80 14.07C26.82 13.94 26.85 13.80 26.85 13.74\
    C26.86 13.69 26.86 13.62 26.86 13.56C26.86 13.51 26.86 13.42 26.88 13.35C26.91 13.10 26.82 12.50 26.71 12.19C26.68 12.13 26.65 12.04 26.63 12.00\
    C26.62 11.97 26.60 11.89 26.60 11.83C26.60 11.77 26.59 11.69 26.56 11.60C26.53 11.53 26.50 11.42 26.48 11.36C26.47 11.30 26.42 11.19 26.39 11.12\
    C26.38 11.05 26.33 10.92 26.30 10.81C26.27 10.71 26.24 10.57 26.21 10.49C26.09 10.16 26.03 10.01 25.98 9.92C25.95 9.87 25.92 9.78 25.91 9.70\
    C25.88 9.58 25.81 9.48 25.63 9.13C25.33 8.58 25.12 8.29 24.84 7.99C24.78 7.93 24.68 7.81 24.62 7.72C24.54 7.64 24.45 7.54 24.40 7.47\
    C24.27 7.32 23.96 6.96 23.89 6.87C23.80 6.73 23.71 6.63 23.61 6.58C23.57 6.55 23.51 6.50 23.45 6.41C23.24 6.12 23.04 5.97 22.69 5.82\
    C22.28 5.64 22.17 5.58 22.17 5.44C22.17 5.35 22.05 5.21 21.81 5.05C21.76 5.02 21.70 4.96 21.66 4.93C21.63 4.88 21.54 4.84 21.49 4.81\
    C21.43 4.77 21.31 4.68 21.22 4.62C21.13 4.55 20.99 4.46 20.91 4.43C20.67 4.30 20.63 4.29 20.57 4.21C20.47 4.12 20.37 4.06 20.29 4.03\
    C20.25 4.02 20.17 3.97 20.13 3.93C20.03 3.85 19.96 3.82 19.90 3.82C19.84 3.82 19.73 3.76 19.64 3.68C19.49 3.55 19.38 3.50 18.84 3.35\
    C18.62 3.29 18.41 3.23 18.29 3.17C18.21 3.14 18.14 3.12 18.03 3.11C17.96 3.09 17.88 3.09 17.87 3.09C17.85 3.08 17.77 3.08 17.70 3.06\
    C17.50 3.05 17.40 3.00 17.33 2.92C17.24 2.80 16.89 2.76 16.58 2.80C16.49 2.82 16.42 2.80 16.11 2.70C15.97 2.65 15.91 2.50 15.95 2.33\
    C15.98 2.24 15.97 2.21 15.91 2.12C15.83 2.01 15.83 1.98 15.92 1.94C16.20 1.79 16.27 1.56 16.11 1.32C16.06 1.24 15.98 1.13 15.95 1.07\
    C15.76 0.74 15.64 0.65 15.30 0.65C15.20 0.65 15.09 0.65 15.07 0.63C15.01 0.62 14.80 0.60 14.76 0.62ZM15.17 1.27C15.18 1.29 15.21 1.35 15.24 1.38\
    C15.26 1.42 15.32 1.48 15.36 1.53C15.44 1.59 15.48 1.65 15.51 1.71C15.54 1.76 15.58 1.82 15.59 1.85C15.64 1.92 15.62 1.94 15.51 2.00\
    C15.38 2.06 15.35 2.09 15.36 2.23C15.36 2.36 15.33 2.39 15.18 2.44C15.12 2.45 15.01 2.50 14.94 2.53C14.80 2.59 14.79 2.61 14.60 2.56\
    C14.45 2.55 14.39 2.50 14.33 2.41C14.30 2.36 14.26 2.32 14.23 2.30C14.04 2.21 14.01 2.14 14.12 2.01C14.16 1.97 14.16 1.95 14.16 1.83\
    C14.16 1.63 14.21 1.56 14.33 1.48C14.39 1.45 14.47 1.41 14.53 1.38C14.59 1.33 14.63 1.32 14.73 1.32C14.77 1.30 14.88 1.29 14.94 1.27\
    C15.04 1.23 15.11 1.23 15.17 1.27ZM13.97 3.38C14.04 3.39 14.19 3.41 14.32 3.44C14.53 3.50 14.77 3.52 15.17 3.52C16.12 3.52 17.20 3.65 17.93 3.83\
    C18.46 3.99 18.99 4.20 19.12 4.33C19.22 4.41 19.25 4.43 19.37 4.44C19.52 4.46 19.72 4.53 19.81 4.59C19.84 4.62 19.91 4.67 19.96 4.68\
    C20.00 4.70 20.07 4.74 20.11 4.77C20.20 4.85 20.40 4.97 20.69 5.11C21.19 5.38 21.46 5.55 21.66 5.73C21.76 5.81 22.26 6.26 22.77 6.70\
    C24.01 7.81 24.48 8.42 25.01 9.67C25.04 9.75 25.09 9.86 25.12 9.92C25.13 9.98 25.21 10.14 25.27 10.27C25.31 10.40 25.44 10.68 25.53 10.86\
    C25.75 11.33 25.81 11.56 26.03 12.47C26.07 12.68 26.12 12.88 26.19 13.24C26.19 13.30 26.22 13.45 26.24 13.56C26.25 13.66 26.28 13.85 26.30 13.94\
    C26.31 14.04 26.35 14.21 26.36 14.32C26.38 14.44 26.41 14.57 26.42 14.65C26.48 14.88 26.41 14.91 25.91 14.83C25.74 14.82 25.71 14.82 25.54 14.83\
    C25.44 14.85 25.31 14.86 25.28 14.88C24.45 14.97 23.77 15.12 23.77 15.23C23.77 15.38 24.95 15.50 26.22 15.48C26.82 15.47 27.03 15.47 27.65 15.42\
    C28.07 15.39 28.09 15.41 27.92 15.73C27.67 16.24 27.18 16.61 26.54 16.74C26.36 16.77 26.47 16.77 24.39 16.80C23.55 16.82 23.14 16.83 23.02 16.85\
    C22.89 16.86 21.93 16.88 21.66 16.88C21.63 16.88 21.32 16.88 20.99 16.88C20.40 16.88 20.38 16.88 20.25 16.83C20.08 16.79 19.96 16.80 19.82 16.85\
    C19.73 16.88 19.70 16.88 19.38 16.89C19.17 16.89 19.02 16.89 19.00 16.91C18.96 16.93 18.64 16.93 17.93 16.94C16.53 16.96 16.35 16.96 15.94 16.93\
    C15.67 16.89 15.51 16.89 15.39 16.91C15.29 16.91 15.03 16.91 14.82 16.93C14.36 16.93 14.23 16.94 14.07 17.00C13.95 17.05 13.94 17.06 13.82 17.02\
    C13.74 17.00 13.71 17.00 13.60 17.02C13.54 17.02 13.35 17.03 13.16 17.03C12.86 17.03 12.84 17.03 12.75 17.06C12.66 17.11 12.66 17.11 12.59 17.08\
    C12.50 17.03 12.44 17.03 12.36 17.08C12.27 17.12 11.98 17.11 11.59 17.02C11.16 16.91 10.19 16.89 8.45 16.97C6.91 17.02 5.14 17.00 4.96 16.91\
    C4.87 16.86 4.81 16.86 4.65 16.91C4.49 16.96 4.12 16.97 4.00 16.96C3.93 16.93 3.88 16.93 3.79 16.94C3.70 16.96 3.65 16.96 3.52 16.93\
    C3.42 16.91 3.27 16.89 3.21 16.88C2.35 16.77 1.79 16.30 1.56 15.51C1.51 15.33 1.48 15.35 2.26 15.32C2.59 15.30 3.02 15.27 3.23 15.26\
    C4.15 15.21 4.64 15.20 5.53 15.26C5.79 15.27 6.12 15.29 6.26 15.30C6.97 15.35 7.20 15.35 7.75 15.35C8.05 15.33 8.39 15.32 8.48 15.32\
    C8.60 15.30 8.92 15.30 9.64 15.30C14.01 15.32 14.95 15.06 12.03 14.65C11.97 14.63 11.87 14.62 11.83 14.62C11.59 14.56 10.61 14.56 10.18 14.60\
    C10.07 14.62 10.02 14.62 9.95 14.60C9.87 14.59 9.66 14.59 9.17 14.59C8.75 14.59 8.45 14.59 8.31 14.57C8.20 14.57 7.88 14.56 7.63 14.56\
    C7.34 14.54 7.11 14.54 7.07 14.53C6.99 14.51 6.76 14.51 6.14 14.51C5.25 14.53 5.09 14.54 4.67 14.59C4.53 14.60 4.27 14.62 4.12 14.62\
    C3.96 14.63 3.77 14.63 3.70 14.65C3.58 14.65 3.56 14.65 3.53 14.62C3.49 14.57 3.49 14.62 3.58 14.12C3.61 13.92 3.65 13.71 3.65 13.63\
    C3.70 13.41 3.77 12.86 3.80 12.62C3.91 11.81 4.06 11.21 4.24 10.78C4.44 10.33 4.62 9.99 5.32 8.86C5.64 8.35 6.11 7.72 6.50 7.28\
    C6.55 7.23 6.64 7.11 6.70 7.02C6.82 6.88 7.35 6.34 7.47 6.26C7.51 6.25 7.57 6.19 7.61 6.16C7.66 6.11 7.72 6.06 7.76 6.03C7.79 6.00 7.88 5.94 7.96 5.88\
    C8.02 5.82 8.14 5.73 8.22 5.69C8.29 5.62 8.40 5.55 8.46 5.50C8.52 5.47 8.64 5.38 8.75 5.31C8.84 5.25 8.96 5.17 8.99 5.14C9.02 5.09 9.13 5.03 9.20 5.00\
    C9.26 4.96 9.43 4.87 9.55 4.79C9.81 4.64 9.89 4.61 10.04 4.56C10.10 4.53 10.19 4.49 10.24 4.47C10.45 4.35 10.51 4.32 10.63 4.27\
    C10.71 4.24 10.89 4.20 11.05 4.15C11.21 4.11 11.39 4.06 11.46 4.03C11.54 4.00 11.63 3.97 11.68 3.96C11.71 3.94 11.77 3.93 11.78 3.93\
    C11.83 3.93 12.16 3.82 12.25 3.79C12.28 3.77 12.34 3.73 12.39 3.70C12.47 3.64 12.48 3.62 12.59 3.62C12.66 3.62 12.74 3.61 12.78 3.59\
    C12.83 3.58 12.91 3.56 12.97 3.56C13.13 3.53 13.30 3.50 13.38 3.46C13.44 3.42 13.45 3.42 13.53 3.44C13.59 3.46 13.60 3.44 13.68 3.41\
    C13.77 3.36 13.77 3.36 13.97 3.38ZM13.85 17.68C13.88 17.70 13.94 17.71 14.00 17.73C14.07 17.76 14.09 17.76 14.21 17.74\
    C14.35 17.71 15.06 17.73 15.38 17.76C15.48 17.77 15.59 17.77 15.77 17.76C16.03 17.74 16.03 17.74 16.15 17.79C16.26 17.82 16.27 17.82 16.38 17.81\
    C16.58 17.77 16.89 17.77 17.06 17.79C17.26 17.82 17.56 17.82 18.08 17.81C18.55 17.77 18.58 17.79 18.46 17.93C18.44 17.97 18.38 18.05 18.34 18.09\
    C18.29 18.15 18.23 18.23 18.20 18.25C18.14 18.31 18.11 18.38 18.06 18.52C18.05 18.58 18.00 18.68 17.97 18.76C17.82 19.14 17.77 19.26 17.74 19.40\
    C17.70 19.58 17.67 19.66 17.56 19.79C17.49 19.90 17.46 19.97 17.43 20.10C17.41 20.14 17.38 20.22 17.35 20.26C17.32 20.31 17.29 20.37 17.27 20.41\
    C17.24 20.51 17.21 20.54 17.08 20.60C17.00 20.64 16.91 20.70 16.88 20.73C16.77 20.81 16.73 20.82 16.50 20.79C16.11 20.76 15.95 20.72 15.64 20.52\
    C15.56 20.47 15.47 20.41 15.44 20.40C15.30 20.32 15.20 20.20 15.20 20.14C15.20 20.02 14.89 19.81 14.53 19.66C14.41 19.61 14.38 19.60 14.27 19.47\
    C14.12 19.32 13.98 19.22 13.86 19.14C13.82 19.12 13.75 19.06 13.72 19.03C13.60 18.90 13.50 18.82 13.41 18.82C13.30 18.82 13.25 18.79 13.10 18.67\
    C12.88 18.46 12.24 18.06 12.10 18.03C12.03 18.02 11.92 17.96 11.78 17.84C11.71 17.79 11.77 17.74 11.89 17.74C11.95 17.76 12.04 17.76 12.10 17.76\
    C12.18 17.77 12.25 17.77 12.34 17.81C12.50 17.87 12.60 17.87 12.72 17.79C12.80 17.76 12.81 17.76 12.98 17.76C13.44 17.77 13.39 17.77 13.47 17.71\
    C13.54 17.65 13.68 17.64 13.85 17.68ZM20.11 17.71C20.51 17.73 20.58 18.09 20.32 18.72C20.05 19.38 20.13 20.72 20.51 21.69\
    C20.79 22.46 21.16 22.86 21.75 23.05C21.96 23.11 21.99 23.14 21.95 23.30C21.93 23.37 21.93 23.39 21.96 23.48C21.98 23.57 21.98 23.68 21.98 24.42\
    C21.98 25.27 21.99 25.95 22.05 26.44C22.08 26.68 22.07 26.69 21.78 26.66C21.23 26.59 21.10 26.57 20.98 26.54C20.90 26.54 20.78 26.53 20.72 26.51\
    C20.60 26.50 20.58 26.50 20.02 26.39C18.97 26.19 18.25 25.94 17.64 25.56C17.53 25.50 17.35 25.39 17.21 25.33C17.06 25.27 16.71 25.10 16.44 24.98\
    C16.15 24.84 15.86 24.71 15.82 24.69C15.54 24.59 15.06 24.39 14.77 24.27C14.60 24.21 14.39 24.13 14.30 24.09C14.12 24.01 14.16 24.05 13.69 23.43\
    C13.50 23.17 13.28 22.90 13.21 22.83C13.13 22.74 12.97 22.54 12.84 22.37C12.72 22.20 12.57 22.02 12.53 21.96C12.47 21.89 12.40 21.79 12.37 21.75\
    C12.36 21.70 12.31 21.63 12.27 21.58C12.22 21.54 12.15 21.43 12.09 21.35C11.80 20.93 11.63 20.75 11.22 20.47C11.10 20.38 10.93 20.26 10.84 20.20\
    C10.77 20.14 10.66 20.07 10.61 20.05C10.57 20.03 10.49 19.99 10.45 19.94C10.33 19.84 10.22 19.76 9.93 19.56C9.67 19.38 9.58 19.32 9.33 19.08\
    C9.08 18.88 9.02 18.72 9.08 18.47C9.23 17.87 9.86 17.64 10.42 17.96C10.72 18.12 10.84 18.18 10.93 18.20C11.01 18.20 11.02 18.20 11.09 18.28\
    C11.16 18.35 11.16 18.35 11.24 18.35C11.36 18.35 11.45 18.41 11.83 18.73C12.12 18.99 12.19 19.05 12.40 19.17C12.48 19.20 12.69 19.35 12.89 19.49\
    C13.21 19.72 13.98 20.25 14.60 20.67C14.74 20.76 15.01 20.96 15.24 21.11C15.50 21.29 15.67 21.40 15.70 21.42C15.74 21.42 15.94 21.46 16.14 21.49\
    C16.44 21.54 16.71 21.60 16.99 21.64C17.05 21.64 17.09 21.63 17.24 21.49C17.32 21.43 17.40 21.37 17.46 21.35C17.56 21.31 17.59 21.28 17.68 21.16\
    C17.71 21.10 17.79 21.01 17.84 20.95C17.93 20.85 17.94 20.82 17.96 20.73C17.99 20.63 18.02 20.57 18.08 20.46C18.09 20.44 18.11 20.38 18.12 20.32\
    C18.14 20.26 18.17 20.19 18.23 20.10C18.32 19.93 18.43 19.64 18.58 19.12C18.73 18.61 18.73 18.62 18.96 18.32C19.20 17.99 19.25 17.96 19.55 17.81\
    C19.75 17.70 19.79 17.68 19.90 17.70C19.93 17.70 20.03 17.70 20.11 17.71ZM24.13 23.17C24.25 23.24 24.25 23.31 24.25 24.54\
    C24.27 25.44 24.27 25.44 24.31 25.56C24.37 25.68 24.37 25.75 24.30 26.10C24.25 26.35 24.25 26.95 24.30 27.56C24.33 28.18 24.37 28.12 23.98 28.12\
    C23.69 28.12 23.65 28.14 23.36 28.18C22.98 28.24 22.95 28.24 22.98 28.09C22.99 28.04 22.98 27.21 22.95 27.09C22.95 27.06 22.93 26.97 22.92 26.91\
    C22.90 26.83 22.90 26.63 22.90 26.25C22.89 25.95 22.89 25.66 22.87 25.60C22.84 25.44 22.83 25.18 22.84 25.09C22.84 25.04 22.84 24.95 22.84 24.87\
    C22.83 24.78 22.83 24.74 22.84 24.63C22.89 24.42 22.87 24.09 22.81 23.98C22.77 23.92 22.77 23.89 22.75 23.74C22.75 23.65 22.74 23.52 22.72 23.48\
    C22.69 23.28 22.72 23.25 23.16 23.21C23.57 23.16 24.05 23.14 24.13 23.17ZM12.00 5.35C11.97 5.38 11.92 5.40 11.87 5.40C11.80 5.40 11.66 5.50 11.46 5.70\
    C11.40 5.75 11.39 5.76 11.34 5.76C11.30 5.76 11.25 5.78 11.22 5.79C11.19 5.82 11.15 5.84 11.10 5.84C11.01 5.84 10.95 5.87 10.89 5.94\
    C10.84 6.00 10.83 6.00 10.77 6.00C10.49 6.00 10.52 6.29 10.83 6.61C10.93 6.73 11.05 6.72 11.15 6.56C11.21 6.46 11.24 6.44 11.34 6.49\
    C11.37 6.50 11.43 6.52 11.45 6.53C11.48 6.53 11.63 6.50 11.68 6.47C11.71 6.46 11.74 6.44 11.77 6.43C11.83 6.43 11.86 6.40 11.95 6.28\
    C11.98 6.22 12.01 6.20 12.09 6.17C12.18 6.12 12.21 6.08 12.21 6.00C12.21 5.97 12.21 5.91 12.22 5.87C12.25 5.72 12.19 5.44 12.10 5.35\
    C12.07 5.31 12.06 5.31 12.00 5.35ZM8.78 7.02C8.75 7.05 8.70 7.10 8.66 7.19C8.58 7.34 8.57 7.34 8.42 7.40C8.26 7.46 8.11 7.61 8.05 7.75\
    C8.04 7.78 7.98 7.87 7.91 7.91C7.87 7.98 7.81 8.07 7.78 8.13C7.75 8.19 7.69 8.26 7.61 8.34C7.51 8.45 7.49 8.46 7.49 8.52C7.49 8.67 7.43 8.78 7.34 8.78\
    C7.23 8.78 7.20 8.81 7.10 9.01C7.02 9.17 6.99 9.20 6.93 9.26C6.81 9.36 6.73 9.45 6.69 9.54C6.67 9.58 6.63 9.66 6.58 9.69C6.50 9.78 6.49 9.81 6.47 9.96\
    C6.46 10.11 6.43 10.16 6.31 10.25C6.20 10.33 6.17 10.37 6.16 10.48C6.14 10.51 6.12 10.58 6.09 10.63C5.93 10.95 6.08 11.13 6.44 11.12\
    C6.64 11.10 6.67 11.09 6.73 10.95C6.76 10.87 6.82 10.80 6.87 10.75C6.97 10.63 6.99 10.60 6.99 10.48C6.97 10.39 6.97 10.39 7.02 10.28\
    C7.08 10.18 7.10 10.14 7.07 10.07C7.04 10.01 7.07 9.98 7.14 9.98C7.17 9.96 7.22 9.95 7.26 9.92C7.29 9.89 7.37 9.84 7.43 9.80\
    C7.52 9.75 7.55 9.74 7.58 9.66C7.61 9.61 7.66 9.57 7.69 9.55C7.72 9.54 7.76 9.48 7.79 9.42C7.84 9.36 7.90 9.30 7.93 9.26C7.99 9.22 8.01 9.19 8.02 9.14\
    C8.02 9.07 8.05 9.04 8.20 8.93C8.35 8.83 8.39 8.79 8.40 8.69C8.42 8.63 8.43 8.58 8.46 8.52C8.49 8.49 8.54 8.42 8.57 8.37C8.58 8.32 8.61 8.28 8.63 8.28\
    C8.64 8.26 8.67 8.23 8.70 8.19C8.73 8.16 8.78 8.11 8.79 8.10C8.96 8.02 9.10 7.84 9.10 7.72C9.10 7.64 9.10 7.61 9.16 7.52C9.22 7.41 9.22 7.38 9.16 7.20\
    C9.10 7.02 8.92 6.93 8.78 7.02ZM26.95 27.65C26.92 27.67 26.85 27.68 26.79 27.70C26.51 27.74 26.15 28.09 26.19 28.26\
    C26.24 28.41 26.24 28.44 26.15 28.51C26.04 28.62 26.04 28.67 26.19 28.89C26.25 28.97 26.30 29.06 26.31 29.11C26.35 29.20 26.48 29.32 26.57 29.33\
    C26.60 29.35 26.66 29.36 26.71 29.39C26.82 29.45 26.92 29.44 27.06 29.35C27.16 29.27 27.16 29.27 27.32 29.26C27.48 29.24 27.50 29.24 27.60 29.03\
    C27.68 28.86 27.70 28.79 27.67 28.70C27.65 28.64 27.67 28.61 27.73 28.58C27.94 28.47 27.94 28.27 27.71 28.10C27.65 28.06 27.57 27.98 27.56 27.95\
    C27.47 27.80 27.44 27.76 27.38 27.73C27.24 27.63 27.06 27.62 26.95 27.65Z
    """

  /// In white, or in its colours
  func draw(in rect: CGRect, coloured: Bool) {
    guard let context = UIGraphicsGetCurrentContext() else { return }
    let side: CGFloat = self == .rings || self == .food || self == .weather ? 32 : self == .target ? 282 : 24
    context.saveGState()
    context.translateBy(x: rect.minX, y: rect.minY)
    context.scaleBy(x: rect.width / side, y: rect.height / side)
    func line(_ path: UIBezierPath, _ colour: UIColor, _ width: CGFloat) {
      (coloured ? colour : .white).setStroke()
      path.lineWidth = width
      path.lineCapStyle = .round
      path.lineJoinStyle = .round
      path.stroke()
    }
    func through(_ points: [(CGFloat, CGFloat)]) -> UIBezierPath {
      let path = UIBezierPath()
      for (index, point) in points.enumerated() {
        let place = CGPoint(x: point.0, y: point.1)
        if index == 0 { path.move(to: place) } else { path.addLine(to: place) }
      }
      return path
    }
    switch self {
    case .rings:
      for (radius, colour) in [(12.6, DockIcon.red), (8.4, DockIcon.leaf), (4.2, DockIcon.blue)] {
        // Three quarters of a circle, open at the bottom
        line(UIBezierPath(arcCenter: CGPoint(x: 16, y: 16), radius: radius, startAngle: .pi * 0.75, endAngle: .pi * 2.25, clockwise: true), colour, 2.9)
      }
    case .chart:
      for (x, y) in [(4.5, 17), (10, 14.5), (15.5, 15.5), (21, 11.5)] as [(CGFloat, CGFloat)] {
        line(through([(x, 20.5), (x, y)]), DockIcon.green, 3)
      }
      line(through([(3, 11.5), (9, 6.5), (13, 9.5), (20, 3.5)]), DockIcon.red, 2.2)
      line(through([(15.5, 3), (20.5, 3), (20.5, 8)]), DockIcon.red, 2.2)
    case .weather:
      // The sign for sun and clouds in src/air/signPaths.ts: middle, radius, and from where to where in degrees
      let bumps: [(CGFloat, CGFloat, CGFloat, CGFloat, CGFloat)] = [
        (5.29, 23.41, 4.12, 96.9, 265.9), (7.78, 18.97, 2.8, 173.2, 298.1), (14.42, 19.88, 6.3, 212.4, 355.7), (20.17, 23.49, 4.12, -82.6, 77),
      ]
      let cloud = UIBezierPath()
      for (x, y, radius, from, to) in bumps {
        cloud.addArc(withCenter: CGPoint(x: x, y: y), radius: radius, startAngle: from * .pi / 180, endAngle: to * .pi / 180, clockwise: true)
      }
      cloud.close()
      line(cloud, DockIcon.ink, 2)
      line(UIBezierPath(arcCenter: CGPoint(x: 19.6, y: 12.6), radius: 5.6, startAngle: -169 * .pi / 180, endAngle: 60 * .pi / 180, clockwise: true), DockIcon.ink, 2)
      let beams: [[(CGFloat, CGFloat)]] = [
        [(27.6, 12.6), (30.5, 12.6)], [(25.26, 18.26), (27.31, 20.31)], [(13.94, 6.94), (11.89, 4.89)], [(19.6, 4.6), (19.6, 1.7)], [(25.26, 6.94), (27.31, 4.89)],
      ]
      for beam in beams { line(through(beam), DockIcon.ink, 2) }
    case .food:
      (coloured ? DockIcon.brown : .white).setFill()
      DockIcon.dish.fill()
    case .target:
      // It has more lines than the others, so it is a little bigger
      context.translateBy(x: 141, y: 141)
      context.scaleBy(x: 1.1, y: 1.1)
      context.translateBy(x: -175, y: -177)
      func oval(_ rx: CGFloat, _ ry: CGFloat) -> UIBezierPath {
        let path = UIBezierPath(ovalIn: CGRect(x: -rx, y: -ry, width: 2 * rx, height: 2 * ry))
        path.apply(CGAffineTransform(translationX: 181, y: 180).rotated(by: 4 * .pi / 180))
        return path
      }
      line(oval(60, 87), DockIcon.gold, 11)
      (coloured ? DockIcon.gold : .white).setFill()
      let ring = oval(43, 67)
      ring.append(oval(24, 42))
      ring.usesEvenOddFillRule = true
      ring.fill()
      oval(13, 22).fill()
      let rim = UIBezierPath()
      rim.move(to: CGPoint(x: 190, y: 93))
      rim.addCurve(to: CGPoint(x: 262, y: 180), controlPoint1: CGPoint(x: 234, y: 92), controlPoint2: CGPoint(x: 263, y: 128))
      rim.addCurve(to: CGPoint(x: 176, y: 267), controlPoint1: CGPoint(x: 261, y: 232), controlPoint2: CGPoint(x: 226, y: 268))
      line(rim, DockIcon.gold, 11)
      line(through([(178, 173), (58, 138)]), DockIcon.gold, 11)
      line(through([(90, 148), (82, 122), (48, 115), (58, 138), (40, 155), (70, 164), (90, 148)]), DockIcon.gold, 11)
      for leg in [[(150, 266), (140, 290)], [(199, 268), (209, 310)], [(232, 256), (248, 286)]] as [[(CGFloat, CGFloat)]] {
        line(through(leg), DockIcon.gold, 13)
      }
      let rays: [[(CGFloat, CGFloat)]] = [
        [(113, 62), (131, 81)], [(190, 42), (192, 68)], [(277, 61), (260, 81)],
        [(310, 120), (281, 127)], [(283, 187), (310, 191)], [(273, 242), (300, 259)],
      ]
      for ray in rays { line(through(ray), DockIcon.gold, 11) }
    case .gear:
      var points: [(CGFloat, CGFloat)] = []
      for tooth in 0..<8 {
        for (turn, radius) in [(-13, 7.6), (-8.5, 10.4), (8.5, 10.4), (13, 7.6)] as [(CGFloat, CGFloat)] {
          let angle = (CGFloat(tooth) * 45 + turn) * .pi / 180
          points.append((12 + radius * sin(angle), 12 - radius * cos(angle)))
        }
      }
      let teeth = through(points)
      teeth.close()
      line(teeth, DockIcon.blue, 2.2)
      line(UIBezierPath(ovalIn: CGRect(x: 8.8, y: 8.8, width: 6.4, height: 6.4)), DockIcon.blue, 2.2)
    }
    context.restoreGState()
  }
}

private final class DockIconView: UIView {
  private let icon: DockIcon
  private let coloured: Bool

  init(_ icon: DockIcon, coloured: Bool) {
    self.icon = icon
    self.coloured = coloured
    super.init(frame: CGRect(x: 0, y: 0, width: 36, height: 36))
    isOpaque = false
    isUserInteractionEnabled = false
    contentMode = .redraw
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError() }

  override func draw(_ rect: CGRect) { icon.draw(in: bounds.insetBy(dx: 3, dy: 3), coloured: coloured) }
}

/// Every icon is there twice: white, and in its colours. The coloured one shows only where the lens is.
@available(iOS 26.0, *)
private final class LensControl: UISegmentedControl {
  var onChoose: ((Int) -> Void)?
  private let white = DockIcon.allCases.map { DockIconView($0, coloured: false) }
  private let coloured = DockIcon.allCases.map { DockIconView($0, coloured: true) }
  /// A knock for every icon, something soft in between while the finger slides, and the strongest when it lets go
  private let knock = UIImpactFeedbackGenerator(style: .rigid)
  private let brush = UIImpactFeedbackGenerator(style: .soft)
  private let drop = UIImpactFeedbackGenerator(style: .heavy)
  /// Where the finger last felt something, and whether it has slid to another icon
  private var felt: CGFloat = 0
  private var slid = false
  private var link: CADisplayLink?
  private var seen = CGRect.null
  private var still = 0
  private weak var lens: UIView?
  /// Where it was before the finger came
  private var before: Int?

  /// Keeps the display link from keeping the control
  private final class Eye: NSObject {
    weak var control: LensControl?
    @objc func look(_ link: CADisplayLink) {
      if let control { control.follow() } else { link.invalidate() }
    }
  }

  convenience init() {
    self.init(items: DockIcon.names)
    selectedSegmentIndex = 0
    accessibilityTraits = .tabBar
    showsLargeContentViewer = false
    selectedSegmentTintColor = UIColor.white.withAlphaComponent(0.15)
    // Until the lens is found, or all would show their colours for a moment
    for icon in coloured { icon.layer.mask = CAShapeLayer() }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    for case let image as UIImageView in subviews { image.alpha = 0 }
    hideLabels(in: self)
    let segments = found("UISegment", in: self).sorted { $0.convert($0.bounds, to: self).minX < $1.convert($1.bounds, to: self).minX }
    if segments.count == white.count {
      for (index, segment) in segments.enumerated() {
        for icon in [white[index], coloured[index]] {
          if icon.superview !== segment { segment.addSubview(icon) }
          icon.center = CGPoint(x: segment.bounds.midX, y: segment.bounds.midY)
        }
      }
    }
    wake()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    link?.invalidate()
    link = nil
    guard window != nil else { return }
    let eye = Eye()
    eye.control = self
    link = CADisplayLink(target: eye, selector: #selector(Eye.look))
    link?.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
    link?.add(to: .main, forMode: .common)
  }

  override func didAddSubview(_ subview: UIView) {
    super.didAddSubview(subview)
    hideLabels(in: subview)
  }

  private func hideLabels(in view: UIView) {
    if view is UILabel { view.isHidden = true }
    view.subviews.forEach(hideLabels)
  }

  private func found(_ name: String, in view: UIView) -> [UIView] {
    view.subviews.flatMap { String(describing: type(of: $0)) == name ? [$0] : found(name, in: $0) }
  }

  private func wake() {
    still = 0
    link?.isPaused = false
  }

  private func follow() {
    if lens?.window == nil { lens = found("_UILiquidLensView", in: self).first }
    let own = layer.presentation() ?? layer
    var rect: CGRect
    if let lens {
      let shown = lens.layer.presentation() ?? lens.layer
      rect = own.convert(shown.bounds, from: shown)
    } else {
      // Not found, in an iOS that does it differently: the colours jump, everything else still works
      let width = bounds.width / CGFloat(max(1, numberOfSegments))
      rect = CGRect(x: width * CGFloat(max(0, selectedSegmentIndex)), y: 0, width: width, height: bounds.height)
    }
    if rect == seen {
      still += 1
      if still > 3 { link?.isPaused = true }
      return
    }
    still = 0
    seen = rect
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for (plain, bright) in zip(white, coloured) {
      let place = bright.layer.presentation() ?? bright.layer
      let mine = own.convert(place.bounds, from: place)
      let hole = UIBezierPath(roundedRect: rect.offsetBy(dx: -mine.minX, dy: -mine.minY), cornerRadius: rect.height / 2)
      let inside = bright.layer.mask as? CAShapeLayer ?? CAShapeLayer()
      inside.path = hole.cgPath
      bright.layer.mask = inside
      let outside = plain.layer.mask as? CAShapeLayer ?? CAShapeLayer()
      let all = UIBezierPath(rect: plain.bounds.insetBy(dx: -200, dy: -200))
      all.append(hole)
      outside.fillRule = .evenOdd
      outside.path = all.cgPath
      plain.layer.mask = outside
    }
    CATransaction.commit()
  }

  func choose(_ index: Int) {
    guard before == nil, index != selectedSegmentIndex, DockIcon.allCases.indices.contains(index) else { return }
    selectedSegmentIndex = index
    wake()
  }

  // By itself the lens only comes up when the chosen icon is dragged. It has to come to the finger, wherever that is.
  private func go(to touch: UITouch, sliding: Bool) {
    let width = bounds.width / CGFloat(max(1, numberOfSegments))
    let x = min(max(touch.location(in: self).x, 0), bounds.width - 1)
    let index = min(Int(x / width), numberOfSegments - 1)
    if selectedSegmentIndex != index || !sliding {
      slid = sliding
      selectedSegmentIndex = index
      felt = x
      knock.impactOccurred(intensity: 1)
      knock.prepare()
    } else if abs(x - felt) >= width / 4 {
      felt = x
      brush.impactOccurred(intensity: 0.55)
      brush.prepare()
    }
    wake()
  }

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let touch = touches.first {
      before = selectedSegmentIndex
      slid = false
      [knock, brush, drop].forEach { $0.prepare() }
      go(to: touch, sliding: false)
    }
    super.touchesBegan(touches, with: event)
  }

  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let touch = touches.first { go(to: touch, sliding: true) }
    super.touchesMoved(touches, with: event)
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
    before = nil
    wake()
    // After a tap the knock was enough
    if slid { drop.impactOccurred(intensity: 1) }
    // Also for the page that is open already: it closes what lies over it
    onChoose?(selectedSegmentIndex)
    super.touchesEnded(touches, with: event)
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
    if let before { selectedSegmentIndex = before }
    before = nil
    wake()
    super.touchesCancelled(touches, with: event)
  }
}

@available(iOS 26.0, *)
final class Dock: UIView {
  enum Track: String { case none, clear, regular }

  var onChoose: ((Int) -> Void)? {
    get { control.onChoose }
    set { control.onChoose = newValue }
  }
  /// The glass that all icons lie on
  var track = Track.clear { didSet { if track != oldValue { showTrack() } } }
  /// How much #000000 is in the glass: 0 is plain glass, at 1 nothing shines through
  var black = 0.3 { didSet { if black != oldValue { showTrack() } } }
  private let control = LensControl()
  private let glass = UIVisualEffectView()

  override init(frame: CGRect) {
    super.init(frame: frame)
    overrideUserInterfaceStyle = .dark
    glass.cornerConfiguration = .capsule()
    addSubview(glass)
    showTrack()
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError() }

  private func showTrack() {
    control.removeFromSuperview()
    if track == .none {
      glass.effect = nil
      addSubview(control)
    } else {
      let effect = UIGlassEffect(style: track == .clear ? .clear : .regular)
      effect.isInteractive = true
      effect.tintColor = UIColor.black.withAlphaComponent(black)
      glass.effect = effect
      glass.contentView.addSubview(control)
    }
    setNeedsLayout()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    glass.frame = bounds
    control.frame = bounds.insetBy(dx: 4, dy: 4)
  }

  func choose(_ index: Int) { control.choose(index) }
}
