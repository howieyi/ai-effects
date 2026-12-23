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
    // Bring swinging hooves to rest before the torso pivots back to the viewer.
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
        CGPoint(x:mix(front,155+load*1.1*sin(cycle*2-0.7)+4*air),
                y:mix(101,106+load*1.4*cos(cycle*2-0.9)+sin(time*2.4)+crouch*11+pitch*6))
    }
    func hit(_ x: CGFloat, _ y: CGFloat) -> Bool {
        let u = facing < 0 ? 240-x:x
        return hypot((u-head.x)/mix(70,46),(y-head.y+17)/mix(60,45)) < 1 ||
            hypot((u-mix(front,102))/mix(61,66),(y-mix(140,119))/mix(23,37)) < 1
    }
}
