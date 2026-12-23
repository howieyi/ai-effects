import AppKit

private let size = NSSize(width: 240, height: 190)
private let clock = { ProcessInfo.processInfo.systemUptime }

func bounded(_ origin: CGPoint, in frame: CGRect) -> CGPoint {
    CGPoint(x: max(frame.minX, min(origin.x, frame.maxX - size.width)),
            y: max(frame.minY, min(origin.y, frame.maxY - size.height)))
}

func landing(_ elapsed: Double) -> CGFloat {
    guard elapsed >= 0, elapsed < 0.36 else { return 0 }
    return 0.18*exp(-elapsed*11)*sin(26*elapsed)
}

final class LambView: NSView {
    weak var owner: Companion?
    var gaze = CGPoint.zero
    var reach: CGFloat = 0
    var mouth: CGFloat = 0
    var happy = false
    var snackUntil = 0.0
    var holding = false
    var time: Double = 0
    var pose = LambPose.idle
    var phase = 0.0
    var facing: CGFloat = 1
    var offset: CGFloat = 0
    var liftAt = 0.0
    var landedAt = -100.0
    var droppedAt = -100.0
    var load: CGFloat = 1
    var steps: CGFloat = 0
    var flight: WalkFrame?
    var verticalOffset: CGFloat = 0
    var subpixel: CGFloat = 0
    var blend: CGFloat = 1
    var sway: CGFloat = 0
    var squash: CGFloat = 0
    var walk: WalkFrame {
        WalkFrame(distance:steps,turn:blend,facing:facing,time:time,look:gaze.y,load:load)
    }
    var anchor: CGPoint?
    var moved = false
    var pivotBack: (start: Double, frame: WalkFrame)?
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        NSGraphicsContext.saveGraphicsState()
        defer { NSGraphicsContext.restoreGraphicsState() }
        NSBezierPath(rect:bounds).addClip()
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.translateBy(x:offset+subpixel,y:verticalOffset)
        if let flight { flight.paint(); return }
        if squash != 0 {
            ctx.translateBy(x:106,y:177)
            ctx.scaleBy(x:1+squash*0.38,y:1-squash)
            ctx.translateBy(x:-106,y:-177)
        }
        if pose == .walk { walk.paint(); return }
        if let pivot = pivotBack {
            let amount = eased((time-pivot.start)/0.22)
            var frame = pivot.frame
            frame.turn *= 1-amount
            frame.load *= 1-amount
            frame.time = time
            frame.paint()
            return
        }
        drawLamb(time: time, gaze: gaze, reach: reach, happy: happy, holding: holding,
                pose:pose, snack: max(0,snackUntil-time), facing:facing, blend:blend, sway:sway, mouth: holding ? 0 : mouth)
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) {
        if pose == .walk { pivotBack = (clock(),walk) }
        anchor = event.locationInWindow
        moved = false
        owner?.stopAction()
    }
    override func mouseDragged(with event: NSEvent) {
        guard let a = anchor, let w = window else { return }
        let p = w.convertPoint(toScreen: event.locationInWindow)
        let origin = CGPoint(x:p.x - a.x, y:p.y - a.y)
        if !moved && hypot(origin.x-w.frame.minX,origin.y-w.frame.minY) < 4 { return }
        if !moved {
            owner?.voice.play(.lift)
            liftAt = max(clock(), (pivotBack?.start ?? -1)+0.22)
        }
        sway = min(1,max(-1,sway-(origin.x-w.frame.minX)/85))
        moved = true
        let screen = NSScreen.screens.first { $0.frame.contains(p) } ?? w.screen
        if let screen { w.setFrameOrigin(bounded(origin, in: screen.visibleFrame)) }
    }
    override func mouseUp(with event: NSEvent) {
        if anchor != nil && !moved { owner?.pet() }
        anchor = nil
        if moved {
            droppedAt = clock()
            if droppedAt-liftAt < 0.08 { droppedAt = -100 }
            landedAt = clock()+0.12
            moved = false
            owner?.stopAction()
        }
    }
    override func rightMouseDown(with event: NSEvent) {
        if let menu = owner?.status.menu { NSMenu.popUpContextMenu(menu, with: event, for: self) }
    }
}

final class Companion: NSObject, NSApplicationDelegate {
    let lamb = LambView(frame: NSRect(origin: .zero, size: size))
    let panel = NSPanel(contentRect: NSRect(origin:.zero, size:size),
                        styleMask:[.borderless,.nonactivatingPanel], backing:.buffered, defer:false)
    let status = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
    let toy = FolderToy()
    let voice = LambVoice()
    var routine: Routine?
    var lastPointer: CGPoint?
    var stillSince = 0.0
    var lastAction: Activity?
    var wanderAt = 0.0
    var autoplay = true
    var requested: DispatchWorkItem?
    var nearbySince: Double?
    var next = 0.0
    var releaseAt = 0.0
    var happyUntil = 0.0
    var jump: (start: Double, path: Leap, caught: Bool?)?
    let wakePanel = NSPanel(contentRect:NSRect(x:0,y:0,width:72,height:30),
                            styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
    let wakeButton = WakeButton(frame:NSRect(x:0,y:0,width:72,height:30))
    var quiet = false
    var lastDraw = 0.0
    var timer: Timer?
    var screen: NSScreen? {
        NSScreen.screens.first { $0.frame.contains(NSEvent.mouseLocation) } ?? NSScreen.main
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        lamb.owner = self
        panel.contentView = lamb
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle]
        panel.ignoresMouseEvents = true
        status.button?.title = "🐑"
        status.button?.toolTip = "棉花羊 · 点一下摸头，拖动换位置"
        let menu = NSMenu()
        for (title, action) in [("跳起来追鼠标", #selector(callLamb)), ("摸摸头", #selector(pet)),
                                ("回到屏幕左下角", #selector(home)), ("安静模式（点击穿透）", #selector(toggle(_:))),
                                ("退出棉花羊", #selector(quit))] {
            let item = menu.addItem(withTitle:title, action:action, keyEquivalent:"")
            item.target = self
        }
        menu.insertItem(.separator(), at:2)
        for (index, activity) in Activity.allCases.enumerated() {
            let item = NSMenuItem(title:activity.rawValue,action:#selector(performActivity(_:)),keyEquivalent:"")
            item.target = self
            menu.insertItem(item, at:index+3)
        }
        let autoplayItem = NSMenuItem(title:"自由活动",action:#selector(togglePlay(_:)),keyEquivalent:"")
        autoplayItem.target = self
        autoplayItem.state = .on
        menu.insertItem(autoplayItem,at:7)
        menu.insertItem(.separator(),at:8)
        let sound = menu.insertItem(withTitle:"小羊声音",action:#selector(toggleVoice(_:)),keyEquivalent:"",at:9)
        sound.target = self
        sound.state = voice.enabled ? .on : .off
        let speak = menu.insertItem(withTitle:"咩一声",action:#selector(speakNow),keyEquivalent:"",at:10)
        speak.target = self
        menu.insertItem(.separator(),at:11)
        let feedItem = menu.insertItem(withTitle:"喂一口三叶草",action:#selector(feed),keyEquivalent:"",at:2)
        feedItem.target = self
        status.menu = menu
        home()
        wanderAt = clock()+14
        panel.orderFrontRegardless()
        if CommandLine.arguments.contains("--check") { verify(); return }
        startTimer()
    }
    func startTimer() {
        let t = Timer(timeInterval:1/60, repeats:true) { [weak self] _ in
            self?.tick(clock(), NSEvent.mouseLocation)
        }
        timer = t
        RunLoop.main.add(t, forMode:.common)
    }

    func applicationDidChangeScreenParameters(_ notification: Notification) {
        // macOS also posts this for small Dock/menu-bar inset changes.
        // Preserve the current walk unless its display geometry really changed.
        guard let screen = panel.screen else { home(); return }
        let area = screen.visibleFrame
        if let r = routine {
            if abs(r.area.minX-area.minX) <= 2 && abs(r.area.minY-area.minY) <= 2 &&
                abs(r.area.width-area.width) <= 2 && abs(r.area.height-area.height) <= 2 { return }
            stopAction()
        }
        if jump != nil { stopAction() }
        panel.setFrameOrigin(bounded(panel.frame.origin,in:area))
        positionWakePanel()
    }
    @objc func home() {
        guard let f = screen?.visibleFrame else { return }
        stopAction()
        panel.setFrameOrigin(bounded(CGPoint(x:f.minX+24,y:f.minY), in:f))
        positionWakePanel()
    }
    @objc func performActivity(_ sender: NSMenuItem) {
        guard let action = Activity(rawValue:sender.title) else { return }
        begin(action,now:clock())
    }
    @objc func togglePlay(_ sender: NSMenuItem) {
        autoplay.toggle()
        sender.state = autoplay ? .on : .off
        stopAction()
    }
    @objc func toggleVoice(_ sender: NSMenuItem) {
        voice.toggle()
        sender.state = voice.enabled ? .on : .off
        if !voice.enabled { lamb.mouth = 0 }
    }
    @objc func speakNow() {
        guard !quiet && voice.enabled else { return }
        stopAction()
        happyUntil = 0
        voice.bleat()
    }
    @objc func quit() { NSApp.terminate(nil) }
    @objc func toggle(_ sender: NSMenuItem) {
        setQuiet(!quiet)
    }
    func setQuiet(_ enabled: Bool) {
        guard quiet != enabled else { return }
        quiet = enabled
        voice.quiet = quiet
        status.menu?.item(withTitle:"安静模式（点击穿透）")?.state = quiet ? .on : .off
        stopAction()
        panel.ignoresMouseEvents = true
        timer?.invalidate()
        timer = nil
        if !quiet { startTimer() }
        else {
            happyUntil = 0
            lamb.anchor = nil
            lamb.moved = false
            lamb.mouth = 0
        }
        updateWakePanel()
        tick(clock(),NSEvent.mouseLocation)
    }
    func stopAction(at now: Double = ProcessInfo.processInfo.systemUptime) {
        requested?.cancel()
        requested = nil
        if toy.visible { toy.hide() }
        routine = nil
        lamb.offset = 0
        lamb.pose = .idle
        lamb.flight = nil
        lamb.verticalOffset = 0
        lamb.subpixel = 0
        lamb.phase = 0
        wanderAt = now+Double.random(in:15...32)
        nearbySince = nil
        jump = nil
        releaseAt = 0
        lamb.snackUntil = 0
        next = now+2
    }
    @objc func feed() {
        guard !quiet else { return }
        let now = clock()
        stopAction(at:now)
        lamb.snackUntil = now+3
        happyUntil = now+3.8
        next = now+6
        voice.play(.pet)
        tick(now,NSEvent.mouseLocation)
    }
    @objc func pet() {
        stopAction()
        voice.play(.pet)
        happyUntil = clock()+1.8
        next = clock()+6
        tick(clock(),NSEvent.mouseLocation)
    }
    @objc func callLamb() {
        guard !quiet else { return }
        // Let the menu close before choosing the landing point.
        stopAction()
        let task = DispatchWorkItem { [weak self] in
            guard let self, !self.quiet, self.lamb.anchor == nil, let frame = self.screen?.visibleFrame else { return }
            let p = NSEvent.mouseLocation
            self.pounce(clock(), p, frame)
        }
        requested = task
        DispatchQueue.main.asyncAfter(deadline:.now()+0.8, execute:task)
    }
    func pounce(_ now: Double, _ p: CGPoint, _ frame: CGRect) {
        let to = bounded(CGPoint(x:p.x-106,y:p.y-36),in:frame)
        let from = frame.intersects(panel.frame) ? panel.frame.origin : to
        if hypot(from.x-to.x,from.y-to.y) < 32 {
            voice.play(.catch)
            releaseAt = now+4
            next = now+10
            return
        }
        jump = (now,Leap(from:from,to:to,area:frame,reduced:NSWorkspace.shared.accessibilityDisplayShouldReduceMotion),nil)
        happyUntil = 0
        next = now+10
    }
    func tick(_ now: Double, _ p: CGPoint) {
        if lastPointer.map({ hypot($0.x-p.x,$0.y-p.y) > 6 }) ?? true {
            lastPointer = p
            stillSince = now
        }
        let dt = min(0.15,max(0,now-lamb.time))
        if let pivot = lamb.pivotBack, now-pivot.start >= 0.22 || quiet {
            lamb.pivotBack = nil
        }
        lamb.mouth = voice.mouth(dt)
        lamb.sway *= exp(-7*dt)
        lamb.squash = landing(now-lamb.landedAt)
        lamb.flight = nil
        lamb.verticalOffset = 0
        lamb.subpixel = 0
        lamb.blend = 1
        lamb.time = now
        lamb.reach = 0
        lamb.pose = .idle
        if lamb.moved {
            lamb.pose = .lifted
            lamb.phase = max(0,now-lamb.liftAt)
            lamb.blend = eased(lamb.phase/0.16)
        } else if now-lamb.droppedAt >= 0 && now-lamb.droppedAt < 0.18 && routine == nil && !quiet && jump == nil {
            lamb.pose = .lifted
            lamb.phase = now-lamb.liftAt
            lamb.blend = eased((0.18-now+lamb.droppedAt)/0.18)
        } else if routine != nil {
            animateRoutine(now)
        }
        if var j = jump {
            let elapsed = now-j.start
            if elapsed >= j.path.touchdown && j.caught == nil {
                j.caught = hypot(p.x-j.path.to.x-106,p.y-j.path.to.y-36) < 74
                jump = j
            }
            if elapsed < j.path.duration {
                displayLeap(j.path,elapsed:elapsed)
            } else {
                panel.setFrameOrigin(j.path.to)
                jump = nil
                if j.caught == true {
                    voice.play(.catch)
                    releaseAt = now+4
                }
                else { happyUntil = now+0.8 }
            }
        }
        let x = p.x-panel.frame.minX-lamb.offset, y = panel.frame.maxY-p.y
        let distance = hypot(x-106,y-100)
        let scale = max(64,distance)
        let before = lamb.gaze
        lamb.gaze = CGPoint(x:(x-106)/scale, y:(y-100)/scale)
        if lamb.pose == .swat {
            lamb.gaze = CGPoint(x:lamb.facing,y:min(1,0.3+max(0,lamb.phase-1.25)))
        } else if lamb.pose == .walk {
            lamb.gaze = CGPoint(x:lamb.facing*0.84,y:lamb.gaze.y*0.45)
        }
        let inertia = exp(-dt*13)
        lamb.gaze.x += (before.x-lamb.gaze.x)*inertia
        lamb.gaze.y += (before.y-lamb.gaze.y)*inertia
        lamb.happy = now < happyUntil && lamb.pose == .idle
        lamb.holding = now < releaseAt
        let faceY: CGFloat = lamb.pose == .sleep ? 85+34*lamb.blend:85
        let onLamb = lamb.pose == .walk ? lamb.walk.hit(x,y) : hypot((x-106)/71,(y-faceY)/62) <= 1 ||
            (46...166).contains(x) && (112...159).contains(y)
        let pass = quiet || (lamb.anchor == nil && (!onLamb || lamb.flight != nil || jump != nil))
        if panel.ignoresMouseEvents != pass { panel.ignoresMouseEvents = pass }
        let available = !quiet && jump == nil && routine == nil && lamb.anchor == nil &&
            now >= next && NSEvent.pressedMouseButtons == 0
        if available && autoplay && now >= wanderAt && distance > 200 {
            let still = now-stillSince
            var choices = Activity.allCases.filter { $0 != lastAction }
            if still > 22 && lastAction != .sleep {
                choices += [.sleep,.sleep,.sleep]
            }
            let action: Activity = lastAction == nil ? .walk : (still > 60 ? .sleep : choices.randomElement() ?? .peek)
            begin(action,now:now)
        } else if available &&
           distance > 95 && distance < 195,
           let frame = panel.screen?.visibleFrame, frame.contains(p) {
            if let since = nearbySince {
                if now-since >= 0.42 {
                    pounce(now,p,frame)
                    nearbySince = nil
                }
            } else { nearbySince = now }
        } else { nearbySince = nil }
        // Idle and sleeping artwork changes slowly. Keep input polling responsive.
        if lamb.pose == .idle && jump == nil && lamb.pivotBack == nil && routine == nil &&
           !quiet && now-lamb.landedAt > 0.4 && now-lastDraw < 1.0/32 { return }
        lastDraw = now
        lamb.needsDisplay = true
    }
    func verify() {
        voice.verify()
        let frame = panel.frame
        let now = clock()
        let face = CGPoint(x:frame.minX+106,y:frame.maxY-100)
        tick(now,face)
        precondition(panel.isVisible && !panel.isOpaque && !panel.ignoresMouseEvents)
        tick(now,frame.origin)
        precondition(panel.ignoresMouseEvents)
        let target = CGPoint(x:frame.minX+106,y:frame.minY+36)
        pounce(now,target,panel.screen!.visibleFrame)
        tick(now+0.5,target)
        precondition(lamb.holding)
        pet()
        precondition(!lamb.holding && lamb.happy)
        let away = CGPoint(x:target.x+130,y:target.y+40)
        pounce(now,away,panel.screen!.visibleFrame)
        let path = jump!.path
        tick(now+path.takeoff+path.airTime/2,away)
        precondition(lamb.flight != nil && panel.ignoresMouseEvents)
        tick(now+path.duration+0.02,away)
        precondition(lamb.holding && lamb.flight == nil)
        pet()
        pounce(now,target,panel.screen!.visibleFrame)
        tick(now+2,CGPoint.zero)
        precondition(!lamb.holding)
        let switchItem = status.menu!.item(withTitle:"安静模式（点击穿透）")!
        toggle(switchItem)
        tick(now,face)
        precondition(panel.ignoresMouseEvents && quiet)
        toggle(switchItem)
        precondition(!quiet && timer?.isValid == true)
        if let path = ProcessInfo.processInfo.environment["PATCH_LAMB_PREVIEW"] {
            lamb.holding = true
            lamb.happy = false
            lamb.gaze = .zero
            lamb.time = 1.0
            lamb.display()
            let bitmap = lamb.bitmapImageRepForCachingDisplay(in:lamb.bounds)!
            lamb.cacheDisplay(in:lamb.bounds,to:bitmap)
            try! bitmap.representation(using:.png,properties:[:])!.write(to: URL(fileURLWithPath:path))
        }
        feed()
        precondition(lamb.snackUntil > clock() && lamb.happy)
        home()
        precondition(lamb.snackUntil == 0)
        verifyActivities()
        verifyRecovery()
        print("OK: panel, hit regions, pounce, pet, miss")
        NSApp.terminate(nil)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
if let iconDir = ProcessInfo.processInfo.environment["PATCH_LAMB_ICONSET"] {
    try writeIcons(to:URL(fileURLWithPath:iconDir))
    exit(0)
}
let companion = Companion()
app.delegate = companion
app.run()

extension Companion: NSMenuItemValidation {
    func validateMenuItem(_ menuItem: NSMenuItem) -> Bool {
        if menuItem.action == #selector(feed) { return !quiet }
        if menuItem.action == #selector(speakNow) { return voice.enabled && !quiet }
        return true
    }
}
