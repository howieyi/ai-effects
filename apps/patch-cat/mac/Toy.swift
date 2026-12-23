import AppKit

/// Draw a fictional 64 x 54 desktop folder. No Finder access or real files.
final class FolderSticker: NSView {
    var degrees: CGFloat = 0
    var clipBottom: CGFloat = 0

    override func draw(_ dirtyRect: NSRect) {
        NSGraphicsContext.saveGraphicsState()
        defer { NSGraphicsContext.restoreGraphicsState() }
        // Keep the falling toy off monitors arranged below this one.
        NSBezierPath(rect: bounds
            .intersection(CGRect(x: 0, y: clipBottom, width: 100, height: 100))).addClip()
        var transform = AffineTransform()
        transform.translate(x: 50, y: 50)
        transform.rotate(byDegrees: degrees)
        (transform as NSAffineTransform).concat()

        func rounded(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) -> NSBezierPath {
            NSBezierPath(roundedRect: NSRect(x: x, y: y, width: w, height: h), xRadius: r, yRadius: r)
        }
        let back = rounded(-32,-26,64,47,6)
        back.append(rounded(-32,11,28,16,6))
        NSColor(srgbRed: 0.11, green: 0.43, blue: 0.77, alpha: 1).setFill()
        back.fill()
        NSColor.white.setFill()
        rounded(-29,3,58,15,3).fill()
        let cover = rounded(-32,-27,64,41,6)
        let sky = NSColor(srgbRed: 0.53, green: 0.88, blue: 1, alpha: 1)
        let sea = NSColor(srgbRed: 0.18, green: 0.59, blue: 0.96, alpha: 1)
        NSGradient(starting: sea, ending: sky)?.draw(in: cover, angle: 90)
        NSColor.white.withAlphaComponent(0.56).setStroke()
        cover.lineWidth = 1
        cover.stroke()

        let badge = NSBezierPath(ovalIn: NSRect(x: 1, y: -23, width: 28, height: 28))
        NSColor(srgbRed: 1, green: 0.83, blue: 0.42, alpha: 1).setFill()
        badge.fill()
        NSColor.white.setStroke()
        badge.lineWidth = 2
        badge.stroke()
        let ink = NSColor(srgbRed: 0.16, green: 0.14, blue: 0.22, alpha: 1)
        ink.setFill()
        rounded(9,-16,12,8,4).fill()
        for (x,y) in [(6,-11),(10,-7),(16,-7),(20,-11)] {
            NSBezierPath(ovalIn: NSRect(x:x, y:y, width:4, height:5)).fill()
        }
    }
}

final class FolderToy {
    private let sticker = FolderSticker(frame: CGRect(x: 0, y: 0, width: 100, height: 100))
    private let panel: NSPanel
    private var start = CGPoint.zero
    var visible: Bool { panel.isVisible }

    init() {
        panel = NSPanel(contentRect: sticker.bounds, styleMask: [.borderless, .nonactivatingPanel],
                        backing: .buffered, defer: false)
        panel.contentView = sticker
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hidesOnDeactivate = false
        panel.ignoresMouseEvents = true
        panel.hasShadow = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
    }

    func show(center: CGPoint) {
        start = center
        sticker.degrees = 0
        sticker.clipBottom = 0
        sticker.needsDisplay = true
        panel.setFrameOrigin(CGPoint(x:center.x-50, y:center.y-50))
        panel.orderFrontRegardless()
    }

    func hide() { panel.orderOut(nil) }

    func update(elapsed: Double, direction: CGFloat, floor: CGFloat) {
        guard visible else { return }
        let t = CGFloat(max(0,elapsed))
        // Solve the first impact analytically so a dropped frame cannot skip it.
        let ground = floor + 33
        let height = max(0, start.y-ground)
        let g = max(1850, height*1.5)
        let launch = sqrt(2*g*8)
        let impact = sqrt(launch*launch + 2*g*height)
        let hitTime = (launch + impact)/g
        let after = max(0,t-hitTime)
        let bounce = min(310, impact*0.36)
        let y = t < hitTime ? start.y + launch*t - g*t*t/2
                            : ground + bounce*after - g*after*after/2
        if t >= 2.5 || y < floor-45 { hide(); return }
        let x = start.x + direction * (140*min(t,hitTime) + 86*after)
        sticker.degrees = -direction * (255*min(t,hitTime) - 145*after)
        sticker.clipBottom = max(0, floor-y+50)
        sticker.needsDisplay = true
        panel.setFrameOrigin(CGPoint(x:x-50,y:y-50))
    }
}
