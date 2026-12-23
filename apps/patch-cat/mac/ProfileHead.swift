import AppKit

struct KittenFace {
    var mouth: CGFloat = 0
    var gazeX: CGFloat = 0
    var joy = false
    var nap: CGFloat = 0
    var left: CGFloat = 0
    var right: CGFloat = 0
}

// Shared silhouette keeps the muzzle, markings and eye line continuous at a turn.
func drawProfileHead(time: Double, look: CGFloat, turn: CGFloat, facing: CGFloat = 1,
                     expression: KittenFace? = nil) {
    let t = min(1,max(0,turn))
    func mix(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a+(b-a)*t }
    func point(_ x: CGFloat,_ y: CGFloat,_ u: CGFloat,_ v: CGFloat) -> CGPoint {
        CGPoint(x:mix(x,u),y:mix(y,v))
    }
    func start(_ p: CGPoint) -> NSBezierPath {
        let line = NSBezierPath()
        line.move(to:p)
        return line
    }
    func curve(_ path: NSBezierPath, _ a: CGPoint,_ b: CGPoint,_ c: CGPoint) {
        path.curve(to:c,controlPoint1:a,controlPoint2:b)
    }
    func paint(_ p: NSBezierPath, _ color: NSColor) {
        color.setFill()
        p.fill()
    }
    let ink = NSColor(srgbRed:41/255,green:36/255,blue:57/255,alpha:1)
    let orange = NSColor(srgbRed:1,green:151/255,blue:82/255,alpha:1)
    let fur = NSColor(srgbRed:1,green:250/255,blue:240/255,alpha:1)
    let pink = NSColor(srgbRed:1,green:152/255,blue:158/255,alpha:1)
    func stroke(_ p:NSBezierPath, _ w:CGFloat) {
        ink.setStroke()
        p.lineWidth=w
        p.lineCapStyle = .round
        p.lineJoinStyle = .round
        p.stroke()
    }
    func oval(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat) -> NSBezierPath {
        NSBezierPath(ovalIn:CGRect(x:x-w,y:y-h,width:2*w,height:2*h))
    }
    let mirrored = facing < 0
    let ear = (expression?.left ?? pow(max(0,cos(time*2.3)),20)*3.5)*0.65
    let right = (expression?.right ?? 0)*0.65
    let head = start(point(-73,-20,-44,-8))
    curve(head,point(-76,-42,-47,-26),point(-77-ear,-74+ear,-45-ear,-49+ear),point(-62-ear,-74+ear,-33-ear,-48+ear))
    curve(head,point(-51,-74,-24,-47),point(-39,-63,-17,-39),point(-32,-57,-12,-35))
    curve(head,point(-14,-62,-9,-36),point(14,-62,-5,-36),point(32,-57,0,-35))
    curve(head,point(40,-64,4,-39),point(51,-74,6,-46),point(62+right,-74+right,12,-46))
    curve(head,point(77+right,-74+right,19,-46),point(76,-42,21,-37),point(73,-20,21,-32))
    curve(head,point(78,-12,35,-27),point(83,-2,40,-16),point(83,10,42,-5))
    curve(head,point(83,24,43,1),point(77,39,48,1),point(61,46,48,10))
    curve(head,point(44,55,48,26),point(22,56,30,37),point(0,56,3,37))
    curve(head,point(-22,56,-19,37),point(-44,55,-38,34),point(-61,46,-44,18))
    curve(head,point(-86,35,-49,8),point(-90,4,-46,-2),point(-73,-20,-44,-8))
    head.close()
    paint(head,fur)
    NSGraphicsContext.saveGraphicsState()
    head.addClip()
    let near = start(point(-95,-90,-56,-70))
    near.line(to:point(-2,-93,10,-70))
    curve(near,point(0,-34,10,-19),point(-36,-18,-15,-6),point(-89,-4,-52,3))
    near.close()
    paint(near,mirrored ? ink:orange)
    let far = start(point(95,-90,61,-92))
    far.line(to:point(2,-93,-4,-91))
    curve(far,point(0,-34,0,-23),point(36,-18,19,-13),point(89,-4,63,-14))
    far.close()
    paint(far,mirrored ? orange:ink)
    for sign: CGFloat in [-1,1] {
        let close = sign < 0
        let shift = close ? ear:right
        let inner = start(point(sign*62,-37,close ? -36:15,close ? -22:-33))
        curve(inner,point(sign*65,-45,close ? -38:16,close ? -26:-36),
              point(sign*(65+shift),-63+shift,close ? -39-ear:13,close ? -41+ear:-40),
              point(sign*(58+shift),-62+shift,close ? -32-ear:11,close ? -39+ear:-39))
        curve(inner,point(sign*52,-61,close ? -28:10,close ? -38:-39),
              point(sign*47,-55,close ? -24:9,close ? -34:-37),
              point(sign*42,-50,close ? -21:7,close ? -31:-35))
        inner.close()
        paint(inner,pink)
    }
    NSGraphicsContext.restoreGraphicsState()
    stroke(head,3.1)
    func ramp(_ u: CGFloat) -> CGFloat {
        let v = min(1,max(0,u))
        return v*v*(3-2*v)
    }
    let blinkTime = time.truncatingRemainder(dividingBy:4.7)
    let blink = ramp((blinkTime-4.39)/0.1)-ramp((blinkTime-4.53)/0.17)
    let happy = expression?.joy ?? false
    let nap = expression?.nap ?? 0
    let closed: CGFloat = happy ? 1:max(blink,ramp(nap*1.45))
    for side:CGFloat in [-1,1] {
        let close = side < 0
        let amount:CGFloat = close ? 1:max(0,min(1,(0.65-t)*4.2))
        if amount <= 0 { continue }
        let x = close ? mix(-36,16) : mix(36,59)
        let y = mix(6,-2)
        let w = mix(15.5,11.5)*amount
        let h = mix(17.0,12.8)*(1-closed)*sqrt(amount)
        if h < 2 {
            let lid = start(CGPoint(x:x-w*0.83,y:y+2))
            let bow: CGFloat = happy ? -8 : 2+nap*7
            curve(lid,CGPoint(x:x-w*0.4,y:y+bow),CGPoint(x:x+w*0.4,y:y+bow),CGPoint(x:x+w*0.83,y:y+2))
            stroke(lid,3.4*amount)
        } else {
            let dx = x + mix((expression?.gazeX ?? 0)*3.6,1.9)
            let dy = y + min(1,max(-1,look))*2.6
            let eye = oval(dx,dy,w,h)
            paint(eye,ink)
            NSGraphicsContext.saveGraphicsState()
            eye.addClip()
            let light: CGFloat = mirrored ? 1:-1
            paint(oval(dx,dy+h*0.84,w*0.93,h*0.42),NSColor(srgbRed:0.39,green:0.27,blue:0.30,alpha:1))
            paint(oval(dx+light*w*0.31,dy-h*0.34,w*0.31,w*0.31),.white)
            paint(oval(dx-light*w*0.40,dy+h*0.17,w*0.13,w*0.13),fur)
            NSGraphicsContext.restoreGraphicsState()
            stroke(eye,1.6*amount)
        }
        let blushX = close ? mix(-53,-2):mix(53,31)
        let blushY = mix(27,15)
        for k in 0..<5 {
            let r = CGFloat(k)
            paint(oval(blushX,blushY,(14-r)*amount*(1-t*0.23),7.6-r*0.8),pink.withAlphaComponent(0.18))
        }
        for n:CGFloat in [-1,1] {
            let whisker = start(point(68*side,18+4*n,close ? -12:30,12+3*n))
            whisker.line(to:point(93*side,18+9*n,close ? -34:30,13+7*n+sin(time*4)))
            stroke(whisker,1.9*amount)
        }
    }
    let nose = start(point(-4.6,14,40,5))
    curve(nose,point(-6,10,40,2),point(6,10,50,2),point(4.6,14,49,6))
    let end = point(0,19,45,11)
    nose.line(to:end)
    nose.close()
    paint(nose,pink)
    stroke(nose,1.9)
    if let gap = expression?.mouth, gap > 0.06 {
        let opening = oval(0,23+5*gap,7,2+6*gap)
        paint(opening,ink)
        paint(oval(0,24+8*gap,4.2,2.6*gap),pink)
    }
    let mouth = start(point(-11,22,32,15))
    curve(mouth,point(-9,28,35,20),point(-2,27,43,18),end)
    curve(mouth,point(2,27,45,11),point(9,28,45,11),point(11,22,45,11))
    stroke(mouth,2.6)
}
