// SPDX-License-Identifier: Apache-2.0
import CoreGraphics
import Foundation
import Vision

if CommandLine.arguments.count == 2 {
    let screenshot = URL(fileURLWithPath: CommandLine.arguments[1])
    let recognition = VNRecognizeTextRequest()
    try VNImageRequestHandler(url: screenshot, options: [:]).perform([recognition])
    for line in recognition.results ?? [] {
        if let text = line.topCandidates(1).first?.string {
            print(text)
        }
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
