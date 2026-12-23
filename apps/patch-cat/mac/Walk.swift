import AppKit

// All lengths in screen points. Time changes speed, but never the planted foot position.
struct Stride {
    static let length = 52.0
    static let support = 0.63
    static let turn = 0.54
    static let ramp = 0.52
    static let speed = 74.0
    static func duration(_ distance: CGFloat) -> Double {
        2*turn + ramp + max(ramp,distance/speed)
    }
    static func travel(_ t: Double, total: Double) -> CGFloat {
        let moving = total-2*turn
        let u = min(moving,max(0,t-turn))
        func integral(_ s: Double) -> Double {
            if s >= ramp { return s-ramp/2 }
            let v = s/ramp
            return ramp*v*v*v*(1-v/2)
        }
        let fraction = integral(min(u,moving-u))/(moving-ramp)
        return u <= moving/2 ? fraction : 1-fraction
    }
    // Bring swinging paws to rest before the torso pivots back to the viewer.
    static func load(_ t: Double, total: Double) -> CGFloat {
        let v = min(1,max(0,(min(t,total-t)-turn)/0.38))
        return v*v*(3-2*v)
    }
    static func foot(_ distance: CGFloat, hind: Bool, far: Bool) -> (x:CGFloat, lift:CGFloat) {
        // Lateral sequence: hind, same-side fore, opposite hind, opposite fore.
        let step = distance/length + (far ? 0.5:0) + (hind ? 0.19:0) + 0.06
        let p = step-floor(step)
        let s = max(0,(p-support)/(1-support))
        let advance = s*s*s*(10+s*(-15+s*6))
        return ((support/2-p+advance)*length, 8*pow(sin(.pi*s),2))
    }
}

struct WalkFrame {
    var distance: CGFloat
    var turn: CGFloat
    var facing: CGFloat
    var time: Double
    var look: CGFloat
    var load: CGFloat = 1
    var air: CGFloat = 0
    var pitch: CGFloat = 0
    var crouch: CGFloat = 0
    var front: CGFloat { facing < 0 ? 134:106 }
    func mix(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a+(b-a)*turn }
    var cycle: CGFloat { distance * 2 * .pi / Stride.length }
    var head: CGPoint {
        CGPoint(x:mix(front,170+load*1.1*sin(cycle*2-0.7)+4*air),
                y:mix(101,95+load*1.4*cos(cycle*2-0.9)+sin(time*2.4)+crouch*11+pitch*6))
    }
    func hit(_ x: CGFloat, _ y: CGFloat) -> Bool {
        let u = facing < 0 ? 240-x:x
        return hypot((u-head.x)/mix(70,46),(y-head.y)/mix(49,40)) < 1 ||
            hypot((u-mix(front,115))/mix(61,66),(y-mix(140,125))/mix(23,30)) < 1
    }
    func paint() {
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.saveGState()
        defer { ctx.restoreGState() }
        if facing < 0 { ctx.translateBy(x:240,y:0); ctx.scaleBy(x:-1,y:1) }
        let ink = NSColor(srgbRed:0.161,green:0.141,blue:0.224,alpha:1)
        let orange = NSColor(srgbRed:1,green:0.592,blue:0.322,alpha:1)
        let fur = NSColor(srgbRed:1,green:0.98,blue:0.941,alpha:1)
        let shade = NSColor(srgbRed:0.89,green:0.78,blue:0.70,alpha:1)
        func pt(_ x:CGFloat,_ y:CGFloat)->CGPoint { CGPoint(x:x,y:y) }
        func line(_ path:NSBezierPath,_ color:NSColor,_ w:CGFloat) {
            path.lineJoinStyle = .round; path.lineCapStyle = .round
            color.setStroke(); path.lineWidth = w; path.stroke()
        }
        func oval(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ color:NSColor,_ stroke:CGFloat = 0) {
            let p = NSBezierPath(ovalIn:NSRect(x:x-w,y:y-h,width:w*2,height:h*2))
            color.setFill(); p.fill()
            if stroke>0 { line(p,ink,stroke) }
        }
        let hip = pt(mix(front-42,85),mix(142,123+load*1.8*cos(2*cycle+1.2)+crouch*7-pitch*5))
        let chest = pt(mix(front+42,149),mix(142,122+load*1.6*cos(2*cycle-0.8)+crouch*9+pitch*4))
        let tail = NSBezierPath()
        let side:CGFloat = facing < 0 ? -1:1
        let sway = sin(time*2.4)
        let tip = pt(mix(front+side*(98+15*sway),48+10*sin(2.5*time-0.6)-12*air),mix(62+8*sway,47+5*cos(2.3*time)+air*39+crouch*11))
        tail.move(to:pt(mix(front+45*side,75),mix(146,hip.y)))
        tail.curve(to:pt(mix(front+96*side,25+4*sway),mix(117,77)),
                   controlPoint1:pt(mix(front+74*side,48),mix(154,hip.y+13)),
                   controlPoint2:pt(mix(front+92*side,25),mix(145,109)))
        tail.curve(to:tip,controlPoint1:pt(mix(front+99*side,23-5*sway),mix(93,47)),
                   controlPoint2:pt(mix(tip.x-5*side,32+6*sway),mix(80,22)))
        line(tail,ink,mix(31,24)); line(tail,orange,mix(24,18))
        if #available(macOS 14.0, *) {
            ctx.saveGState()
            ctx.addPath(tail.cgPath.copy(strokingWithWidth:mix(24,18),lineCap:.round,lineJoin:.round,miterLimit:1))
            ctx.clip()
            oval(tip.x,tip.y,17,16,fur)
            oval(mix(front+96*side,26),mix(106,74),22,9,ink)
            ctx.restoreGState()
        }

        // One continuous outline from the rump around the near paws to the chest.
        // Far paws tuck under the belly. No separate ankle discs or overdrawn joints.
        func paw(_ hind: Bool, _ far: Bool) -> CGPoint {
            let step = Stride.foot(distance,hind:hind,far:far)
            let sign: CGFloat = hind ? -1:1
            let base: CGFloat = hind ? 84:149
            let reach = hind ? -11-9*pitch : 12+10*pitch
            let x = base+step.x*load*(1-air)+(far ? -4:3)+reach*air
            let lift = step.lift*load + air*(hind ? 12+pitch*6 : 12-pitch*7)
            return pt(mix(front+sign*49,x),mix(177,(far ? 172:177)-lift))
        }
        let hind = paw(true,false), fore = paw(false,false)
        func curve(_ p:NSBezierPath,_ a:CGFloat,_ b:CGFloat,_ c:CGFloat,_ d:CGFloat,_ x:CGFloat,_ y:CGFloat) {
            p.curve(to:pt(x,y),controlPoint1:pt(a,b),controlPoint2:pt(c,d))
        }
        for rear in [true,false] {
            let f = paw(rear,true)
            let root = rear ? hip : chest
            let leg = NSBezierPath()
            leg.move(to:pt(root.x-14,root.y))
            curve(leg,root.x-18,142,f.x-14,f.y-19,f.x-12,f.y-8)
            curve(leg,f.x-10,f.y+3,f.x+12,f.y+2,f.x+13,f.y-5)
            curve(leg,f.x+16,f.y-15,root.x+13,142,root.x+13,root.y)
            leg.close()
            shade.setFill(); leg.fill(); line(leg,ink,2.8)
        }
        let body = NSBezierPath()
        let belly = mix(171,156+3*crouch-6*air)
        let w = mix(19,14)
        body.move(to:pt(hip.x-34,hip.y))
        curve(body,hip.x-31,hip.y-54,chest.x+26,chest.y-57,chest.x+32,chest.y)
        curve(body,chest.x+33,chest.y+20,fore.x+w-2,fore.y-22,fore.x+w,fore.y-12)
        curve(body,fore.x+w+4,fore.y+4,fore.x-w+1,fore.y+5,fore.x-w,fore.y-7)
        curve(body,fore.x-w-1,fore.y-13,fore.x-w-1,belly-1,fore.x-w-6,belly)
        curve(body,fore.x-w-10,belly+2,hind.x+w+7,belly+2,hind.x+w+3,belly)
        curve(body,hind.x+w-1,belly,hind.x+w+1,hind.y-16,hind.x+w,hind.y-9)
        curve(body,hind.x+w,hind.y+4,hind.x-w+1,hind.y+3,hind.x-w,hind.y-8)
        curve(body,hind.x-w-1,hind.y-18,hip.x-36,hip.y+27,hip.x-34,hip.y)
        body.close()
        fur.setFill(); body.fill()
        ctx.saveGState(); body.addClip()
        oval(hip.x-7,hip.y-9,38,36,orange)
        oval(hip.x+40,hip.y-31,21,19,ink)
        oval(chest.x+6,chest.y-22,17,17,orange)
        ctx.restoreGState(); line(body,ink,3.2)
        for f in [hind,fore] {
            for n:CGFloat in [-1,1] {
                let toe = NSBezierPath()
                let u = f.x+n*mix(5,3.1)+turn*2
                toe.move(to:pt(u,f.y-4.8)); toe.line(to:pt(u+0.5,f.y-1.5))
                line(toe,ink,1.65)
            }
        }
        ctx.translateBy(x:head.x,y:head.y)
        ctx.rotate(by:turn*(load*0.023*sin(2*cycle)+pitch*0.13))
        ctx.scaleBy(x:1+0.14*turn,y:1+0.14*turn)
        drawProfileHead(time:time,look:look,turn:turn,facing:facing)
    }
}
