import AppKit

// Keep the entire lamb click-through, with one independent, nonactivating control.
final class WakeButton: NSButton {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func draw(_ dirtyRect: NSRect) {
        let rim = NSColor(srgbRed:0.16,green:0.14,blue:0.22,alpha:1)
        let shape = NSBezierPath(roundedRect:bounds.insetBy(dx:1,dy:1),xRadius:14,yRadius:14)
        (isHighlighted ? NSColor.systemOrange : NSColor(srgbRed:1,green:0.86,blue:0.54,alpha:1)).setFill()
        shape.fill()
        rim.setStroke()
        shape.lineWidth = 2
        shape.stroke()
        let label = NSAttributedString(string:title, attributes:[
            .font:NSFont.systemFont(ofSize:14,weight:.semibold), .foregroundColor:rim
        ])
        label.draw(at:CGPoint(x:bounds.midX-label.size().width/2,y:bounds.midY-label.size().height/2))
    }
}

extension Companion {
    func positionWakePanel() {
        guard quiet, let area = (panel.screen ?? screen)?.visibleFrame else { return }
        let frame = panel.frame
        let x = min(area.maxX-wakePanel.frame.width,max(area.minX,frame.minX+106-wakePanel.frame.width/2))
        let y = min(area.maxY-wakePanel.frame.height,max(area.minY,frame.maxY-30))
        wakePanel.setFrameOrigin(CGPoint(x:x,y:y))
    }

    func updateWakePanel() {
        guard quiet else {
            wakePanel.orderOut(nil)
            return
        }
        wakePanel.backgroundColor = .clear
        wakePanel.isOpaque = false
        wakePanel.hasShadow = false
        wakePanel.hidesOnDeactivate = false
        wakePanel.level = .floating
        wakePanel.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle]
        wakeButton.title = "唤醒"
        wakeButton.toolTip = "关闭安静模式，恢复棉花羊互动"
        wakeButton.target = self
        wakeButton.action = #selector(wakeUp)
        wakeButton.isBordered = false
        wakePanel.contentView = wakeButton
        positionWakePanel()
        wakePanel.orderFrontRegardless()
    }

    @objc func wakeUp() {
        guard quiet else { return }
        setQuiet(false)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        wakeUp()
        panel.orderFrontRegardless()
        return true
    }
}
