import AppKit

/// A run-up, a planted crouch, a ballistic flight and a soft landing.
struct Leap {
    let from: CGPoint
    let to: CGPoint
    let facing: CGFloat
    let run: CGFloat
    let runTime: Double
    let airTime: Double
    let apex: CGFloat
    let rise: CGFloat
    let span: CGFloat
    let reduced: Bool
    let pivot = 0.33
    let gather = 0.18
    let settle = 0.41
    var takeoff: Double { pivot+runTime+gather }
    var touchdown: Double { takeoff+airTime }
    var duration: Double { touchdown+settle }

    init(from: CGPoint, to: CGPoint, area: CGRect, reduced: Bool = false) {
        self.from = from
        self.to = to
        self.reduced = reduced
        let dx = to.x-from.x
        facing = abs(dx)>15 ? (dx<0 ? -1:1) : (from.x+120>area.midX ? -1:1)
        rise = to.y-from.y
        span = hypot(dx,rise)
        run = max(0,abs(dx)-260)
        runTime = run == 0 ? 0 : Stride.duration(run)/2.4
        let room = max(0,area.maxY-190-max(from.y,to.y))
        let clearance = min(room, min(58,span*0.23))
        apex = max(0,rise)+clearance
        let gravity: CGFloat = 2550
        airTime = max(0.2,sqrt(2*apex/gravity)+sqrt(2*(apex-rise)/gravity))
    }

    func sample(_ elapsed: Double, time: Double) -> (CGPoint, WalkFrame) {
        let t = min(duration,max(0,elapsed))
        let f = min(1,max(0,(t-takeoff)/airTime))
        let approach = run > 0 ? Stride.travel((t-pivot)*2.4,total:runTime*2.4)*run : 0
        let launchX = from.x+facing*run
        let x = from.x+facing*approach+(to.x-launchX)*f
        let a = sqrt(apex), b = sqrt(max(0,apex-rise))
        let y = reduced ? from.y+rise*eased(f) : from.y+apex-pow(a-(a+b)*f,2)
        let turn = eased(t/pivot)*eased((duration-t)/0.30)
        let tension = eased((t-takeoff+gather)/0.14)*eased((takeoff+0.05-t)/0.09)
        let cushion = eased((t-touchdown+0.035)/0.105)*eased((touchdown+0.29-t)/0.22)
        let air = sin(.pi*f)
        let nose = (2*f-1)*air
        let load = run > 0 ? Stride.load((t-pivot)*2.4,total:runTime*2.4) : 0
        let frame = WalkFrame(distance:approach,turn:turn,facing:facing,time:time,
                              look:nose,load:load,air:air,pitch:nose,
                              crouch:reduced ? 0 : tension*0.88+cushion*0.79)
        return (CGPoint(x:x,y:y),frame)
    }
}

extension Companion {
    func displayLeap(_ leap: Leap, elapsed: Double) {
        let (pos,frame) = leap.sample(elapsed,time:lamb.time)
        lamb.flight = frame
        panel.setFrameOrigin(pos)
        lamb.subpixel = pos.x-panel.frame.minX
        lamb.verticalOffset = panel.frame.minY-pos.y
    }
}
