import AppKit

enum CatPose { case idle, walk, sleep, peek, swat, lifted }

/// Paint in a flipped 240 × 190 point view. All motion is driven by the host's clock.
func drawCat(time: Double, gaze: CGPoint, reach: CGFloat, happy: Bool, holding: Bool,
             pose: CatPose = .idle, phase: Double = 0, facing: CGFloat = 1,
             blend: CGFloat = 1, sway: CGFloat = 0, mouth: CGFloat = 0) {
    typealias Path = NSBezierPath
    func rgb(_ code: Int) -> NSColor {
        NSColor(srgbRed: CGFloat(code >> 16) / 255, green: CGFloat((code >> 8) & 255) / 255,
                blue: CGFloat(code & 255) / 255, alpha: 1)
    }
    let ink = rgb(0x292439), fur = rgb(0xfffaf0), orange = rgb(0xff9752)
    let pink = rgb(0xff989e), cream = rgb(0xf5dfc8)
    func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }
    func path(_ x: CGFloat, _ y: CGFloat) -> Path {
        let p = Path()
        p.move(to: pt(x, y))
        return p
    }
    func line(_ p: Path, _ width: CGFloat = 3.4, _ color: NSColor = ink) {
        p.lineWidth = width
        p.lineCapStyle = .round
        p.lineJoinStyle = .round
        color.setStroke()
        p.stroke()
    }
    func fill(_ p: Path, _ color: NSColor, _ outline: CGFloat = 0) {
        color.setFill()
        p.fill()
        if outline > 0 { line(p, outline) }
    }
    func oval(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> Path {
        Path(ovalIn: NSRect(x: x-w, y: y-h, width: 2*w, height: 2*h))
    }
    func curve(_ p: Path, _ a: CGFloat, _ b: CGFloat, _ c: CGFloat, _ d: CGFloat,
               _ x: CGFloat, _ y: CGFloat) {
        p.curve(to: pt(x,y), controlPoint1: pt(a,b), controlPoint2: pt(c,d))
    }
    func local(_ paint: () -> Void) {
        NSGraphicsContext.saveGraphicsState()
        defer { NSGraphicsContext.restoreGraphicsState() }
        paint()
    }

    func ramp(_ u: CGFloat) -> CGFloat {
        let t = min(1, max(0, u))
        return t*t*(3-2*t)
    }
    let nap: CGFloat = pose == .sleep ? blend : 0
    let lift: CGFloat = pose == .lifted ? blend : 0
    let windup: CGFloat = pose == .swat ? blend * exp(-pow((phase-1.045)/0.12,2)) : 0
    let breathing = sin(time*2.6)*(1-nap) + sin(time*1.65)*nap
    let kick = phase*8 + 6*(1-exp(-phase*1.3)) + 0.28*sin(phase*6)
    let energy = lift * min(1,0.23 + 0.77*exp(-phase*0.76) + abs(sway)*0.64)
    let drift = 11*lift*sway
    // Lateral motion propagates from the base to the tip.
    func flick(_ at: Double) -> CGFloat {
        let slow = sin(at*2.1 + 0.48*sin(at*0.84))
        let ripple = 0.25*sin(at*5.4)
        return (slow + ripple)*(1-0.90*nap) + 0.6*energy*sin(at*7)
    }
    let tail = path(151+drift, 146-lift*16)
    let tip = 204 + 10*flick(time-0.27) + 0.35*drift
    let tipY = 62 + 69*nap + 7*flick(time-0.4) - reach*8 + 5*windup
    curve(tail, 223-40*nap, 164+22*nap, 188+44*nap+10*flick(time),
          82+79*nap, tip, tipY)
    line(tail, 31)
    line(tail, 24, orange)
    local {
        // Clip bands to the same rounded stroke as the moving tail.
        guard #available(macOS 14.0, *) else { return }
        let shape = tail.cgPath.copy(strokingWithWidth: 24, lineCap: .round, lineJoin: .round, miterLimit: 1)
        NSGraphicsContext.current?.cgContext.addPath(shape)
        NSGraphicsContext.current?.cgContext.clip()
        fill(oval(205, tipY - 13, 33, 30), fur)
        fill(oval(205, 106 + 56*nap, 30, 10), ink)
    }
    func foot(_ sign: CGFloat, hind: Bool) -> CGPoint {
        let beat = kick * (hind ? 0.84 : 1) + (hind ? 1.7 : 0)
        let spread: CGFloat = hind ? 30 : 60
        let height: CGFloat = hind ? 163 : 133
        let x = 106 + sign*spread + drift + 7*energy*sin(beat)
        let y = height + sign*7*energy*cos(beat)
        let rest = pt(106 + sign*(hind ? 31 : 49), hind ? 146 : 161)
        return pt(rest.x + (x-rest.x)*lift, rest.y + (y-rest.y)*lift)
    }
    func limb(_ start: CGPoint, _ toe: CGPoint, _ color: NSColor) {
        let leg = path(start.x, start.y)
        let side: CGFloat = toe.x > 106 ? 1 : -1
        let middle = (start.y+toe.y)*0.5
        curve(leg,start.x+side*9,middle,toe.x-side*4,toe.y+3,toe.x,toe.y)
        line(leg, 30)
        line(leg, 24, color)
    }
    if lift > 0 {
        for sign: CGFloat in [-1,1] {
            let toe = foot(sign, hind:true)
            limb(pt(106 + sign*21 + drift,130), toe, orange)
            fill(oval(toe.x, toe.y, 16, 14), fur, 3)
            fill(oval(toe.x, toe.y+2, 6, 4), pink)
            for dx: CGFloat in [-7,0,7] {
                fill(oval(toe.x+dx,toe.y-(dx == 0 ? 7:5),2.3,2.6),pink)
            }
        }
    }
    fill(oval(109+drift-3*lift, 143-21*lift, 80-30*lift, 31+breathing), orange, 3.5)
    fill(oval(106+drift, 151-19*lift, 54-16*lift, 22-3*lift), cream)
    if lift > 0 {
        for sign: CGFloat in [-1,1] {
            limb(pt(106 + sign*37 + drift,130),foot(sign,hind:false),fur)
        }
    }

    local {
        var transform = AffineTransform()
        var dx = gaze.x * 4
        var dy = breathing * 1.6 + (happy ? -5 : reach * 4)
        var tilt = holding ? 6 : gaze.x * 4
        var height: CGFloat = 1
        let baseX = dx, baseY = dy, baseTilt = tilt
        switch pose {
        case .sleep:
            dx = 0
            dy = 27 + breathing * 1.3
            height = 0.80
            tilt = 2
        case .lifted:
            dx = 3 * sin(kick * 0.5)*energy + sway*3
            dy = -18 + 1.2*energy*cos(kick)
            tilt = 4*sin(kick*0.5)*energy - 6*sway
            height = 0.86
        case .peek:
            dx = facing * 5
            tilt = facing * (9 + 3 * sin(phase*3))
        case .swat:
            dx = facing * (reach*7 - windup*5)
            dy = breathing + windup*4 + reach*2
            tilt = facing * (reach*6 - windup*4)
        case .idle, .walk: break
        }
        dx = baseX + blend*(dx-baseX)
        dy = baseY + blend*(dy-baseY)
        tilt = baseTilt + blend*(tilt-baseTilt)
        height = 1 + blend*(height-1)
        transform.translate(x:106 + dx, y:101 + dy)
        transform.rotate(byDegrees:tilt)
        transform.scale(x:1, y:height)
        transform.translate(x:-106, y:-101)
        (transform as NSAffineTransform).concat()
        func twitch(_ offset: Double) -> CGFloat {
            let u = (time + offset).truncatingRemainder(dividingBy: 6.3)
            return 6*sin(.pi*ramp(u/0.31)) + 4*windup + 3*lift
        }
        NSGraphicsContext.current?.cgContext.translateBy(x:106,y:101)
        drawProfileHead(time:time,look:gaze.y,turn:0,expression:KittenFace(
            mouth:mouth, gazeX:gaze.x, joy:happy, nap:nap, left:twitch(0), right:twitch(2.4)))
        NSGraphicsContext.current?.cgContext.translateBy(x:-106,y:-101)
        if holding {
            let arrow = path(106, 124)
            for point in [pt(113, 161), pt(121, 151), pt(131, 166), pt(139, 161),
                          pt(129, 146), pt(143, 144)] {
                arrow.line(to: point)
            }
            arrow.close()
            line(arrow, 5, .white)
            fill(arrow, ink)
        }
    }

    for sign: CGFloat in [-1, 1] {
        let direction: CGFloat = pose == .swat ? facing : (gaze.x >= 0 ? 1 : -1)
        let stretch = sign == direction ? reach : 0
        var x = 106 + sign * (49 + stretch * 18)
        var y = 161 - stretch * 33 + breathing
        if lift > 0 {
            let toe = foot(sign, hind:false)
            x = toe.x
            y = toe.y
        } else if pose == .swat && sign == facing {
            x = 106 + sign * (49 + stretch * 33 - 6*windup)
            y = 161 - stretch*29 - 14*sin(stretch * .pi) - 10*windup
            if stretch+windup > 0.05 {
                limb(pt(106 + sign*43,153), pt(x,y), fur)
            }
        } else if nap > 0 {
            x = 106 + sign * (49 - 11*nap)
            y = 161
        }
        let paw = path(x-19, y-3)
        curve(paw, x-16, y-24, x+16, y-24, x+19, y-3)
        curve(paw, x+23, y+22, x-23, y+22, x-19, y-3)
        fill(paw, fur, 3.3)
        for dx: CGFloat in [-5, 5] {
            let toe = path(x+dx, y+9)
            toe.line(to: pt(x+dx, y+15))
            line(toe, 2)
        }
        let pad = ramp((max(lift,stretch)-0.32)/0.37)
        if pad > 0 {
            fill(oval(x, y, 7, 5), pink.withAlphaComponent(pad))
            for dx: CGFloat in [-9, 0, 9] {
                fill(oval(x+dx, y - (dx == 0 ? 10 : 7), 2.7, 3), pink.withAlphaComponent(pad))
            }
        }
    }
    if nap > 0 {
        for i in 0...1 {
            let t = (phase * 0.42 + Double(i) * 0.5).truncatingRemainder(dividingBy: 1)
            let x = 180 + 18 * t, y = 64 - 47 * t, r = 7 + 7 * t
            let z = path(x,y)
            z.line(to: pt(x+r,y))
            z.line(to: pt(x,y+r))
            z.line(to: pt(x+r,y+r))
            line(z, 6, fur.withAlphaComponent(nap*sin(.pi*t)))
            line(z, 3, ink.withAlphaComponent(nap*sin(.pi*t)))
        }
    } else if happy {
        let heart = path(108, 31)
        curve(heart, 79, 14, 102, 3, 108, 15)
        curve(heart, 114, 3, 137, 14, 108, 31)
        fill(heart, pink, 2.5)
    }
}
