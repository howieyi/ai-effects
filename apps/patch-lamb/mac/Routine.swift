import AppKit

enum Activity: String, CaseIterable {
    case walk = "沿 Dock 散步"
    case sleep = "趴在窗口上睡觉"
    case peek = "从屏幕边偷看"
    case swat = "把文件夹推下去"
}

func eased(_ t: Double) -> Double {
    let a = min(1, max(0,t))
    return a*a*(3-2*a)
}

struct Routine {
    let action: Activity
    let start: Double
    let from: CGPoint
    let area: CGRect
    let floor: CGFloat
    let facing: CGFloat
    var destination: CGPoint
    var end: CGPoint
    var refresh: Double = 0
    var bedFrom = CGPoint.zero
    var transfer: (start: Double, path: Leap, blend: CGFloat)?
    var settledAt: Double?
    var duration: Double
    var travel: Double
    var path: Leap
    var drop: Leap?
    var hasWindow = false

    static func bed(_ rect: CGRect?, _ area: CGRect) -> CGPoint {
        guard let r = rect?.intersection(area), !r.isNull, r.width >= 120 else {
            return bounded(CGPoint(x:area.midX-106,y:area.minY),in:area)
        }
        // Feet rest on the top border. For maximized apps, curl up inside the top corner.
        return bounded(CGPoint(x:r.minX+18,y:r.maxY-13),in:area)
    }

    init(_ action: Activity, now: Double, origin: CGPoint, screen: NSScreen, window: CGRect?) {
        self.action = action
        start = now
        let a = screen.visibleFrame
        area = a
        floor = screen.frame.minY
        from = a.intersects(CGRect(origin:origin,size:CGSize(width:240,height:190))) ? origin : CGPoint(x:a.midX-120,y:a.minY)
        let right = from.x+106 > a.midX
        facing = right ? -1 : 1
        var dest = from
        var finish = from
        switch action {
        case .walk:
            // Use a horizontal support surface even with a vertical Dock.
            dest.y = a.minY
            finish = bounded(CGPoint(x:dest.x+facing*min(560,a.width*0.5),y:dest.y),in:a)
            duration = Stride.duration(abs(finish.x-dest.x))
        case .sleep:
            dest = Self.bed(window,a)
            hasWindow = window != nil
            duration = 24
        case .peek:
            dest.x = right ? a.maxX-240 : a.minX
            dest.y = min(a.maxY-190,max(a.minY+60,from.y))
            duration = 5.8
        case .swat:
            dest.x = right ? a.maxX-305 : a.minX+65
            dest.y = a.minY+min(a.height*0.42,400)
            duration = 4
        }
        destination = bounded(dest,in:a)
        end = finish
        let span = hypot(destination.x-from.x,destination.y-from.y)
        let reduced = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        path = Leap(from:from,to:destination,area:a,reduced:reduced)
        travel = span < 3 ? 0 : path.duration
        if action == .swat {
            let descent = Leap(from:destination,to:CGPoint(x:destination.x,y:a.minY),area:a,reduced:reduced)
            drop = descent
            duration = 3.15+descent.duration
        }
    }
}

extension Companion {
    func begin(_ action: Activity, now: Double) {
        guard !quiet, lamb.anchor == nil, let display = panel.screen ?? screen else { return }
        stopAction(at:now)
        happyUntil = 0
        let window = action == .sleep ? frontWindowFrame() : nil
        let chosen = window.flatMap { r in NSScreen.screens.max {
            func overlap(_ screen: NSScreen) -> CGFloat {
                let rect = screen.frame.intersection(r)
                return rect.width*rect.height
            }
            return overlap($0) < overlap($1)
        }} ?? display
        routine = Routine(action,now:now,origin:panel.frame.origin,screen:chosen,window:window)
        lastAction = action
    }

    func animateRoutine(_ now: Double) {
        guard var r = routine else { return }
        let t = now-r.start-r.travel
        let reduced = r.path.reduced
        lamb.facing = r.facing
        lamb.phase = max(0,t)
        var pos = r.destination
        if t < 0 {
            displayLeap(r.path,elapsed:t+r.travel)
            return
        } else if t >= r.duration {
            if r.action == .walk { panel.setFrameOrigin(r.end) }
            if r.action == .swat {
                panel.setFrameOrigin(CGPoint(x:r.destination.x,y:r.area.minY))
            }
            stopAction(at:now)
            return
        } else {
            let remaining = r.duration-t
            lamb.blend = eased(t/0.38)*eased(remaining/0.42)
            switch r.action {
            case .walk:
                lamb.pose = .walk
                let u = Stride.travel(t,total:r.duration)
                lamb.load = Stride.load(t,total:r.duration)
                lamb.blend = eased(t/Stride.turn)*eased(remaining/Stride.turn)
                pos.x += (r.end.x-pos.x)*u
                pos.y += (r.end.y-pos.y)*u
            case .sleep:
                lamb.pose = .sleep
                if let trip = r.transfer {
                    let elapsed = now-trip.start
                    if elapsed < 0.33 {
                        lamb.blend = trip.blend*(1-eased(elapsed/0.33))
                        return
                    }
                    if elapsed < 0.33+trip.path.duration {
                        displayLeap(trip.path,elapsed:elapsed-0.33)
                        return
                    }
                    r.transfer = nil
                    r.settledAt = now
                    r.bedFrom = r.destination
                    r.refresh = now+0.25
                    routine = r
                }
                lamb.blend = eased((now-(r.settledAt ?? r.start+r.travel))/1.15)*eased(remaining/0.85)
                if now >= r.refresh {
                    r.refresh = now+0.25
                    r.bedFrom = r.destination
                    let window = frontWindowFrame()
                    if r.hasWindow && window.map({ r.area.intersects($0) }) != true {
                        stopAction(at:now)
                        return
                    }
                    let bed = Routine.bed(window,r.area)
                    let distance = hypot(bed.x-r.destination.x,bed.y-r.destination.y)
                    if !reduced && distance > 150 {
                        let path = Leap(from:panel.frame.origin,to:bed,area:r.area)
                        if remaining > path.duration+1.2 {
                            r.transfer = (now,path,lamb.blend)
                            r.destination = bed
                            routine = r
                            return
                        }
                    }
                    r.destination = bed
                    routine = r
                }
                let settle = reduced ? 1 : eased(1-(r.refresh-now)/0.23)
                pos.x = r.bedFrom.x+(r.destination.x-r.bedFrom.x)*settle
                pos.y = r.bedFrom.y+(r.destination.y-r.bedFrom.y)*settle
            case .peek:
                lamb.pose = .peek
                let hide = eased(t/0.6)-eased((t-5)/0.75)
                let reveal = eased((t-0.9)/0.65)-eased((t-3.9)/0.45)
                lamb.offset = -r.facing*(hide*(r.facing < 0 ? 205:175)-reveal*94)
            case .swat:
                if t >= 3.15, let descent = r.drop {
                    if toy.visible { toy.hide() }
                    displayLeap(descent,elapsed:t-3.15)
                    return
                }
                lamb.pose = .swat
                lamb.blend *= eased((3.15-t)/0.45)
                let strike = t-1.25
                lamb.reach = 0.38*sin(.pi*min(1,t/0.75)) + eased((strike+0.18)/0.18)-eased(strike/0.32)
                if !toy.visible && strike < 0.3 {
                    toy.show(center: CGPoint(x:pos.x+106+r.facing*131,y:pos.y+58))
                }
                if strike >= 0 { toy.update(elapsed:strike,direction:r.facing,floor:r.floor) }
            }
        }
        let target = bounded(pos,in:r.area)
        if panel.frame.origin != target { panel.setFrameOrigin(target) }
        if lamb.pose == .walk {
            lamb.subpixel = target.x-panel.frame.minX
            lamb.steps = abs(target.x-r.destination.x)
        }
    }
}
