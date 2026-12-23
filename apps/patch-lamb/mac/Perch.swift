import AppKit

/// Front-to-back window geometry only. Call on the main thread, at a low
/// frequency while sleeping rather than on every animation frame.
func frontWindowFrame() -> CGRect? {
    let screens = NSScreen.screens
    guard let primary = screens.first,
          let front = NSWorkspace.shared.frontmostApplication,
          front.processIdentifier != ProcessInfo.processInfo.processIdentifier,
          let windows = CGWindowListCopyWindowInfo(
              [.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID
          ) as? [[String: Any]] else { return nil }

    for window in windows {
        guard window[kCGWindowOwnerPID as String] as? pid_t == front.processIdentifier,
              window[kCGWindowLayer as String] as? Int == 0,
              (window[kCGWindowAlpha as String] as? Double ?? 1) > 0.1,
              let bounds = window[kCGWindowBounds as String] as? [String: Any],
              let rect = CGRect(dictionaryRepresentation: bounds as CFDictionary),
              rect.width >= 240, rect.height >= 140 else { continue }

        // Quartz measures down from the primary display's top edge, even
        // for displays to its left or above it. NSScreen.main may differ.
        let frame = CGRect(x: rect.minX, y: primary.frame.maxY - rect.maxY,
                           width: rect.width, height: rect.height)
        if screens.contains(where: {
            let visible = frame.intersection($0.frame)
            return visible.width >= 120 && visible.height >= 32
        }) { return frame }
    }
    return nil
}
