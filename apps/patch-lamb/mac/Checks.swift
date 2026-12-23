import AppKit

extension Companion {
    func verifyActivities() {
        verifyWalk()
        verifyLeaps()
        let now = ProcessInfo.processInfo.systemUptime
        let f = panel.screen!.visibleFrame
        let target = CGPoint(x:f.midX,y:f.midY)
        let top = CGRect(x:f.minX+40,y:f.minY+100,width:430,height:210)
        precondition(Routine.bed(top,f).y == top.maxY-13 || f.height < 490)
        precondition(Routine.bed(nil,f).y == f.minY)
        let sheet = NSImage(size: NSSize(width:960,height:420))
        sheet.lockFocus()
        NSColor(srgbRed:0.8,green:0.78,blue:1,alpha:1).setFill()
        NSRect(origin:.zero,size:sheet.size).fill()
        func capture(_ slot: Int) {
            let bitmap = lamb.bitmapImageRepForCachingDisplay(in:lamb.bounds)!
            lamb.cacheDisplay(in:lamb.bounds,to:bitmap)
            let x = (slot%3)*320 + (slot == 4 ? 60:40)
            let y = slot<3 ? 220:10
            bitmap.draw(in:NSRect(x:x,y:y,width:240,height:190),from:.zero,operation:.sourceOver,fraction:1,respectFlipped:false,hints:nil)
            if slot == 4 {
                let folder = FolderSticker(frame:NSRect(x:0,y:0,width:100,height:100))
                NSGraphicsContext.saveGraphicsState()
                NSGraphicsContext.current?.cgContext.translateBy(x:CGFloat(x+56)+lamb.facing*131,y:CGFloat(y+8))
                folder.draw(folder.bounds)
                NSGraphicsContext.restoreGraphicsState()
            }
        }
        home()
        tick(now,target)
        lamb.happy = true
        lamb.snackUntil = lamb.time+2.4
        capture(0)
        for (index, action) in Activity.allCases.enumerated() {
            if action == .swat { home() }
            let item = status.menu!.item(withTitle:action.rawValue)!
            performActivity(item)
            let run = routine!
            let start = run.start+run.travel
            tick(start+0.01,target)
            let initial = panel.frame.origin
            tick(start+(action == .peek ? 2:1.25),target)
            switch action {
            case .walk:
                precondition(lamb.pose == .walk && initial != panel.frame.origin)
            case .sleep:
                precondition(lamb.pose == .sleep && lamb.flight == nil && f.intersects(panel.frame))
            case .peek:
                precondition(lamb.pose == .peek && abs(lamb.offset)>60)
            case .swat:
                precondition(lamb.pose == .swat && toy.visible && lamb.reach > 0.95)
            }
            capture(index+1)
            tick(start+run.duration-0.01,target)
            precondition(!toy.visible)
            tick(start+run.duration+0.1,target)
            precondition(routine == nil && lamb.offset == 0)
        }
        func mouse(_ type: NSEvent.EventType, x: CGFloat) -> NSEvent {
            NSEvent.mouseEvent(with:type,location:CGPoint(x:x,y:90),modifierFlags:[],
                timestamp:now,windowNumber:panel.windowNumber,context:nil,eventNumber:0,clickCount:1,pressure:1)!
        }
        lamb.mouseDown(with:mouse(.leftMouseDown,x:106))
        lamb.mouseDragged(with:mouse(.leftMouseDragged,x:132))
        tick(now+0.3,target)
        precondition(lamb.pose == .lifted)
        capture(5)
        lamb.mouseUp(with:mouse(.leftMouseUp,x:106))
        tick(now+0.4,target)
        precondition(lamb.pose == .idle && lamb.anchor == nil)
        sheet.unlockFocus()
        if let file = ProcessInfo.processInfo.environment["PATCH_LAMB_POSES"] {
            let bitmap = NSBitmapImageRep(data:sheet.tiffRepresentation!)!
            try! bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:file))
        }
        begin(.swat,now:now)
        tick(now+routine!.travel+0.5,target)
        let quietItem = status.menu!.item(withTitle:"安静模式（点击穿透）")!
        toggle(quietItem)
        precondition(!toy.visible && routine == nil && panel.ignoresMouseEvents)
        print("OK: dock, window, peek, folder, lifted, interruption")
    }
}


private func verifyWalk() {
    let length: CGFloat = 560
    let total = Stride.duration(length)
    for facing: CGFloat in [-1,1] {
        var contacts = [Int:CGFloat]()
        var previous = 0.0
        var tested = 0
        for i in 0...Int(ceil(total*120)) {
            let t = Double(i)/120
            let distance = Stride.travel(t,total:total)*length
            precondition(distance+1e-6 >= previous && distance-previous <= Stride.speed/120+1e-6)
            previous = distance
            let frame = WalkFrame(distance:distance,turn:1,facing:facing,time:t,look:0)
            precondition(frame.hit(facing < 0 ? 240-frame.head.x : frame.head.x,frame.head.y))
            var planted = 0
            for leg in 0..<4 {
                let foot = Stride.foot(distance,hind:leg<2,far:leg%2==0)
                if foot.lift > 1e-9 { contacts[leg] = nil; continue }
                let world = facing*(distance+foot.x)
                if let old = contacts[leg] {
                    precondition(abs(world-old)<0.0001)
                    tested += 1
                }
                planted += 1
                contacts[leg] = world
            }
            precondition(planted >= 2)
        }
        precondition(tested>1000 && abs(previous-length)<1e-6)
        precondition(Stride.load(total-0.3,total:total)==0)
        print("OK: direction",facing,"planted contacts",tested)
    }
}

private func verifyLeaps() {
    let area = CGRect(x:0,y:0,width:1640,height:1000)
    let floor = CGPoint(x:120,y:0)
    let near = CGPoint(x:290,y:0)
    let shelf = CGPoint(x:1320,y:760)
    let ceiling = CGPoint(x:620,y:810)
    for (a,b) in [(floor,near),(near,floor),(floor,shelf),(shelf,floor),
                  (ceiling,shelf),(ceiling,floor),(near,ceiling),(shelf,ceiling)] {
        let path = Leap(from:a,to:b,area:area)
        var last = a
        for i in 0...Int(ceil(path.duration*120)) {
            let t = Double(i)/120
            let (p,body) = path.sample(t,time:t)
            precondition(p.y >= -0.001 && p.y <= 810.001)
            precondition(p.x >= min(a.x,b.x)-0.001 && p.x <= max(a.x,b.x)+0.001)
            precondition(hypot(p.x-last.x,p.y-last.y)<22)
            precondition(body.head.x.isFinite && body.head.y.isFinite)
            last = p
        }
        precondition(hypot(last.x-b.x,last.y-b.y)<0.001)
        precondition(path.sample(path.takeoff-0.05,time:0).1.crouch>0.5)
        precondition(path.sample(path.touchdown+0.075,time:0).1.crouch>0.5)
    }
    print("OK: 8 leap paths, takeoff and landing")
}

extension Companion {
    func verifyRecovery() {
        let item = status.menu!.item(withTitle:"安静模式（点击穿透）")!
        let voiceItem = status.menu!.item(withTitle:"小羊声音")!
        let original = voice.enabled
        if original { toggleVoice(voiceItem) }
        setQuiet(true)
        precondition(panel.ignoresMouseEvents && wakePanel.isVisible && !wakePanel.ignoresMouseEvents)
        precondition(wakeButton.window === wakePanel && !wakeButton.isHidden && wakeButton.isEnabled)
        precondition(wakePanel.screen!.visibleFrame.contains(wakePanel.frame))
        wakeButton.performClick(nil)
        precondition(!quiet && !wakePanel.isVisible && item.state == .off && timer?.isValid == true)
        precondition(!voice.enabled && !voice.quiet)
        toggleVoice(voiceItem)
        precondition(voice.enabled && voiceItem.state == .on)
        if !original { toggleVoice(voiceItem) }
        toggle(item)
        precondition(quiet && item.state == .on && timer == nil)
        _ = applicationShouldHandleReopen(NSApp,hasVisibleWindows:true)
        tick(ProcessInfo.processInfo.systemUptime,CGPoint(x:panel.frame.minX+106,y:panel.frame.minY+90))
        precondition(!quiet && !panel.ignoresMouseEvents && !wakePanel.isVisible && item.state == .off)
        print("OK: wake button, reopen, audio preference, restored input")
    }
}
