// SPDX-License-Identifier: Apache-2.0
import CoreGraphics
import Foundation
import Vision

let arguments = Array(CommandLine.arguments.dropFirst())
if arguments == ["--escape"] {
    guard CGPreflightPostEventAccess() else { exit(1) }
    for down in [true, false] {
        CGEvent(keyboardEventSource: nil, virtualKey: 53, keyDown: down)?.post(tap: .cghidEventTap)
        Thread.sleep(forTimeInterval: 0.07)
    }
    exit(0)
}
if arguments.first == "--click" || arguments.first == "--scroll" {
    guard arguments.count == 3, let x = Double(arguments[1]), let y = Double(arguments[2]),
          (0...1).contains(x), (0...1).contains(y), CGPreflightPostEventAccess() else {
        fputs("The isolated runner did not authorize desktop input.\n", stderr)
        exit(1)
    }
    let display = CGDisplayBounds(CGMainDisplayID())
    let point = CGPoint(x: display.minX + CGFloat(x) * display.width, y: display.minY + CGFloat(y) * display.height)
    if arguments[0] == "--click" {
        let source = CGEventSource(stateID: .hidSystemState)
        for type: CGEventType in [.mouseMoved, .leftMouseDown, .leftMouseUp] {
            let mouse = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: point, mouseButton: .left)
            mouse?.setIntegerValueField(.mouseEventClickState, value: 1)
            mouse?.post(tap: .cghidEventTap)
            Thread.sleep(forTimeInterval: 0.07)
        }
    } else {
        let scroll = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 1, wheel1: -680, wheel2: 0, wheel3: 0)
        scroll?.location = point
        scroll?.post(tap: .cghidEventTap)
    }
    exit(0)
}

if arguments.count == 1 || arguments.first == "--boxes" {
    let screenshot = URL(fileURLWithPath: arguments.last!)
    let recognition = VNRecognizeTextRequest()
    try VNImageRequestHandler(url: screenshot, options: [:]).perform([recognition])
    var labels: [[String: Any]] = []
    for line in recognition.results ?? [] {
        if let text = line.topCandidates(1).first?.string {
            let center = line.boundingBox
            labels.append(["text": text, "x": center.midX, "y": 1 - center.midY])
            if arguments.count == 1 { print(text) }
        }
    }
    if arguments.first == "--boxes" {
        FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: labels))
    }
    exit(0)
}

// Owner, position and size are available independently of the window title.
guard let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)
    as? [[String: Any]] else {
    exit(1)
}
let visible = windows.compactMap { window -> [String: Any]? in
    guard window[kCGWindowLayer as String] as? Int == 0,
          let id = window[kCGWindowNumber as String] as? Int,
          let pid = window[kCGWindowOwnerPID as String] as? Int,
          let owner = window[kCGWindowOwnerName as String] as? String,
          let bounds = window[kCGWindowBounds as String] as? [String: Double],
          (bounds["Width"] ?? 0) >= 150, (bounds["Height"] ?? 0) >= 100 else {
        return nil
    }
    return ["id": id, "pid": pid, "owner": owner, "bounds": bounds]
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: visible))
