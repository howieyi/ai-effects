import AppKit

enum LambPose { case idle, walk, sleep, peek, swat, lifted }

extension WalkFrame {
    func paint() {
        LambArt(time:time).paint(self, gaze:CGPoint(x:facing*turn,y:look))
    }
}

func drawLamb(time: Double, gaze: CGPoint, reach: CGFloat, happy: Bool, holding: Bool,
              pose: LambPose, snack: Double, facing: CGFloat, blend: CGFloat,
              sway: CGFloat, mouth: CGFloat) {
    let frame = WalkFrame(distance:0,turn:0,facing:1,time:time,look:0,load:0)
    LambArt(time:time).paint(frame,gaze:gaze,nap:pose == .sleep ? blend:0,
        lift:pose == .lifted ? blend:0,sway:sway,reach:reach*facing,
        happy:happy,holding:holding,mouth:mouth,snack:snack)
}

private func color(_ n:Int) -> NSColor {
    NSColor(srgbRed:CGFloat(n>>16)/255,green:CGFloat((n>>8)&255)/255,blue:CGFloat(n&255)/255,alpha:1)
}

private struct LambArt {
    let time:Double
    let ink=color(0x392835), fleece=color(0xfffdf3), shade=color(0xeeddd3)
    let face=color(0xf7cda4), rose=color(0xff9093), gold=color(0xffc449)
    typealias P = NSBezierPath
    func ellipse(_ x:CGFloat,_ y:CGFloat,_ a:CGFloat,_ b:CGFloat)->P {
        P(ovalIn:CGRect(x:x-a,y:y-b,width:a*2,height:b*2))
    }
    func stroke(_ p:P,_ width:CGFloat,_ c:NSColor) {
        c.setStroke(); p.lineWidth=width; p.lineCapStyle = .round; p.lineJoinStyle = .round; p.stroke()
    }
    func fill(_ p:P,_ c:NSColor,_ w:CGFloat=0) {
        c.setFill(); p.fill()
        if w>0 { stroke(p,w,ink) }
    }
    func arc(_ x:CGFloat,_ y:CGFloat,_ u:CGFloat,_ v:CGFloat,_ a:CGFloat,_ b:CGFloat,
             _ width:CGFloat=3,_ c:NSColor?=nil) {
        let p=P();p.move(to:CGPoint(x:x,y:y))
        p.curve(to:CGPoint(x:a,y:b),controlPoint1:CGPoint(x:u,y:v),controlPoint2:CGPoint(x:u,y:v))
        stroke(p,width,c ?? ink)
    }
    func local(_ x:CGFloat,_ y:CGFloat,_ scale:CGFloat=1,_ angle:CGFloat=0,_ draw:()->Void) {
        let ctx=NSGraphicsContext.current!.cgContext
        ctx.saveGState(); defer {ctx.restoreGState()}
        ctx.translateBy(x:x,y:y);ctx.rotate(by:angle);ctx.scaleBy(x:scale,y:scale)
        draw()
    }
    // Stroke before filling the union so neighbouring curls share one silhouette.
    func wool(_ x:CGFloat,_ y:CGFloat,_ a:CGFloat,_ b:CGFloat,_ r:CGFloat,_ count:Int) {
        let p=ellipse(x,y,a,b)
        for i in 0..<count {
            let t=2*CGFloat.pi*CGFloat(i)/CGFloat(count)
            let s=r*(1+0.06*cos(5*t))
            p.append(ellipse(x+(a-r*0.72)*cos(t),y+(b-r*0.72)*sin(t),s,s))
        }
        stroke(p,6.6,ink);fill(p,shade)
        local(0,0) {
            p.addClip()
            local(0,-5) { fill(p,fleece) }
        }
    }

    // Draw the ears behind the cheek wool; the near ear swings out on a turn.
    func portrait(turn t:CGFloat, gaze:CGPoint, happy:Bool, nap:CGFloat, air:CGFloat, mouth:CGFloat) {
        let side=t*33
        let profile=eased((t-0.24)/0.76)
        func ear(_ sign:CGFloat) {
            let far=sign>0 ? t:0
            let twitch=sin(time*3.4+sign)+3*pow(max(0,cos(time*1.8+sign)),22)
            local(sign*50+(sign<0 ? 19:-34)*t,-5-3*t,1-far*0.65,sign*(0.58+0.075*twitch+nap*0.45-air*0.42)) {
                let ctx=NSGraphicsContext.current!.cgContext
                ctx.scaleBy(x:sign,y:1)
                let ear=P()
                ear.move(to:.zero)
                ear.curve(to:CGPoint(x:42,y:-5),controlPoint1:CGPoint(x:11,y:-14),controlPoint2:CGPoint(x:32,y:-14))
                ear.curve(to:.zero,controlPoint1:CGPoint(x:41,y:13),controlPoint2:CGPoint(x:19,y:22))
                fill(ear,fleece,3.6)
                local(25,3,1,-0.31) {fill(ellipse(0,0,12,6),rose)}
            }
        }
        ear(1)
        ear(-1)

        // A continuous cloud silhouette, with no dark seam around the face.
        let head=P()
        for (x,y,r) in [(-43,-9,20),(-34,-28,20),(-15,-41,20),(9,-42,21),
                        (31,-32,19),(44,-14,17),(48,5,18),(42,20,19),
                        (26,31,17),(7,34,17),(-12,33,18),(-30,29,17),
                        (-44,18,19),(-48,3,18)] {
            head.append(ellipse(CGFloat(x),CGFloat(y),CGFloat(r),CGFloat(r)))
        }
        head.append(ellipse(0,0,57,45))
        // The bridge and muzzle emerge progressively beyond the cheek.
        head.append(ellipse(40*profile+16,15,20,18))
        stroke(head,7.4,ink)
        fill(head,shade)
        local(0,0) {
            head.addClip()
            local(0,-5) {fill(head,fleece)}
            local(side,10,1-0.06*t) {
                let mask=ellipse(0,0,53,34)
                fill(mask,color(0xffeed9))
                fill(ellipse(0,5,52,30),color(0xfff3e2))
                let blink=pow(max(0,cos(time*1.72+2)),72)
                for s:CGFloat in [-1,1] {
                    let x=s<0 ? -26+17*t : 26+9*t
                    let visible=s<0 ? 1:eased((0.69-t)/0.32)
                    if visible == 0 { continue }
                    let closing=max(nap,blink)
                    local(x+gaze.x*2.6,gaze.y*2-1,1+0.07*t) {
                        NSGraphicsContext.current!.cgContext.scaleBy(x:visible,y:0.7+0.3*visible)
                        NSGraphicsContext.current!.cgContext.setAlpha(eased(visible/0.55))
                        let blush=ellipse(s*8,13,12,6.5)
                        fill(blush,rose.withAlphaComponent(0.77))
                        for i:CGFloat in [-1,1] { arc(s*8+i*4-1,14,s*8+i*4,13,s*8+i*4+1,12,1.5,fleece) }
                        if closing>0.40 || happy {
                            arc(-10,1,0,happy ? -10:7,10,1,3.9)
                        } else {
                            local(0,0) {
                                NSGraphicsContext.current!.cgContext.scaleBy(x:1,y:1-closing)
                                let eye=ellipse(0,0,11.6,13.4)
                                fill(eye,color(0x34252e))
                                eye.addClip()
                                fill(ellipse(0,13,11,5.8),color(0x935747))
                                fill(ellipse(-3.6,-5,4.3,4.3),.white)
                                fill(ellipse(5,2,1.9,1.9),.white)
                            }
                        }
                    }
                }
                local(42*profile,5-6*profile) {
                    fill(ellipse(0,0,4+1.6*profile,2.7+profile),ink)
                    if mouth>0.08 { fill(ellipse(0,8,4,2+5*mouth),rose,2) }
                    arc(-7-profile*5,5+profile,-4,11,0,3,2.7)
                    if profile<0.99 { arc(7*(1-profile),5,4*(1-profile),11,0,3,2.7) }
                }
            }
            let fringe=P()
            for (x,y,r) in [(-35,-27,16),(-15,-24,18),(8,-28,17),(28,-26,17),(40,-23,11)] {
                fringe.append(ellipse(CGFloat(x),CGFloat(y),CGFloat(r),CGFloat(r)))
            }
            local(side*0.7,3) {fill(fringe,color(0xf3d9bf))}
            local(side*0.7,0) {fill(fringe,fleece)}
            arc(-11+side*0.7,-33,-8+side*0.7,-23,side*0.7,-31,2.8,shade)
        }

        // Reveal the near ear across the silhouette as the head turns.
        if t>0 {
            local(0,0) {
                let ctx=NSGraphicsContext.current!.cgContext
                ctx.setAlpha(eased(t/0.38))
                ctx.beginTransparencyLayer(auxiliaryInfo:nil)
                ear(-1)
                ctx.endTransparencyLayer()
            }
        }
        for sign:CGFloat in [-1,1] {
            let far=sign>0 ? eased(t/0.65):0
            if far > 0.94 { continue }
            local(sign*52+(sign<0 ? 23:10)*t,-31+7*t,(0.84+0.19*t)*(1-far)) {
                let ctx=NSGraphicsContext.current!.cgContext
                ctx.setAlpha(1-eased((far-0.47)/0.47))
                ctx.scaleBy(x:sign,y:1)
                fill(ellipse(0,0,20,21),color(0xd18a52),3.6)
                fill(ellipse(0,-3,18,16),color(0xffca7d))
                arc(-8,-12,-4,-16,5,-14,3,color(0xffebbc))
                let curl=P()
                curl.move(to:CGPoint(x:-4,y:13))
                curl.curve(to:CGPoint(x:9,y:-4),controlPoint1:CGPoint(x:5,y:16),controlPoint2:CGPoint(x:16,y:6))
                curl.curve(to:CGPoint(x:3,y:4),controlPoint1:CGPoint(x:2,y:-12),controlPoint2:CGPoint(x:-7,y:0))
                stroke(curl,3,color(0x884c35))
            }
        }
    }

    func paint(_ f:WalkFrame,gaze:CGPoint,nap:CGFloat=0,lift:CGFloat=0,
               sway:CGFloat=0,reach:CGFloat=0,happy:Bool=false,holding:Bool=false,mouth:CGFloat=0,snack:Double=0) {
        let ctx=NSGraphicsContext.current!.cgContext
        ctx.saveGState();defer{ctx.restoreGState()}
        if f.facing<0 { ctx.translateBy(x:240,y:0);ctx.scaleBy(x:-1,y:1) }
        let t=f.turn, air=f.air, bob=sin(time*2.7)
        let cx=f.mix(f.front,102)+sway*lift*9
        let cy=f.mix(132,116)-air*6+nap*15-lift*11+f.crouch*15+f.load*t*2*cos(2*f.cycle)
        let hx=f.head.x+gaze.x*3*(1-t)+reach*9
        let chew = snack > 0 ? sin(snack*13) : 0
        let hy=f.head.y+chew*2-17+nap*34-lift*4+bob*1.6+(happy ? 4:0)
        let scale=1-0.21*t-0.09*lift
        let tailX=cx-57*t
        fill(ellipse(tailX,cy-16+3*sin(6*time),13,12),fleece,3)
        for hind in [true,false] {
            for far in [true,false] {
                let sign:CGFloat=far ? -1:1
                let stride=Stride.foot(f.distance,hind:hind,far:far)
                let x=cx+f.mix(sign*(hind ? 30:22),(hind ? -33:33)+sign*6)
                let push = !hind && reach*sign>0 ? reach:0
                let step=stride.x*f.load*t+air*(hind ? -18:15)
                let wave=lift*sin(time*10+sign*1.6+(hind ? 2:0))
                let toeX=x+step+wave*6+push*64
                let toeY:CGFloat=167-(far ? t*5:0)-stride.lift*f.load*t-12*air
                    - abs(push)*30 + 6*wave - (hind ? 24*(1-t):0) - nap*3
                let hoof=far && t>0.5 ? color(0x594047):color(0x69474b)
                let leg=P();leg.move(to:CGPoint(x:x,y:cy))
                leg.line(to:CGPoint(x:toeX,y:toeY))
                stroke(leg,19,ink);stroke(leg,13,fleece)
                fill(ellipse(toeX,toeY,9,8),hoof,2.6)
            }
        }
        wool(cx,cy,46+10*t+nap*8,26+10*t+lift*7-nap*5+bob,13,15)
        if t>0.45 {
            arc(cx-27,cy-8,cx-23,cy-2,cx-17,cy-9,2,shade)
            arc(cx-9,cy+10,cx-4,cy+16,cx+1,cy+9,2,shade)
        }
        let collarX=hx-3*t
        let collarY=hy+scale*52-10*nap
        local(collarX,collarY,max(0.001,scale*(1-nap)),0.18*sin(time*4)+0.38*f.pitch) {
            fill(ellipse(0,0,26,8),color(0xff706a),3)
            fill(ellipse(0,9,10,10),gold,2.7)
            fill(ellipse(-3,5,3,2),fleece)
            arc(-1,14,0,13,1,14,3)
        }
        local(hx,hy,scale,0.21*f.pitch+(0.105*gaze.x+0.025*sin(time*1.9))*(1-t)+sway*0.15) {
            portrait(turn:t, gaze:CGPoint(x:gaze.x*f.facing,y:gaze.y),
                     happy:happy,nap:nap,air:air,mouth:mouth)
            if snack > 0 {
                let size = eased((3-snack)/0.28)*eased(snack/1.9)
                local(4,19,size,0.16*chew) {
                    let leaf=color(0x77bc6c)
                    arc(0,0,17,7,33,4,4,color(0x407451))
                    for angle:CGFloat in [-1.2,0.3,1.75] {
                        local(33,4,1,angle) {
                            fill(ellipse(0,-8,7,10),leaf,2)
                            arc(0,-2,0,-5,0,-9,1.6,color(0xd9ed92))
                        }
                    }
                }
            }
            if holding {
                let cursor=NSCursor.arrow.image
                cursor.draw(in:CGRect(x:0,y:22,width:27,height:39),from:.zero,operation:.sourceOver,
                            fraction:1,respectFlipped:true,hints:nil)
            }
        }
        if happy {
            local(hx+26,hy-45+3*bob,1+0.08*sin(8*time)) {
                for i in 0..<5 {
                    local(0,0,1,CGFloat(i)*2 * .pi/5) {
                        fill(ellipse(0,-9,6,8),color(0xff95a8),2)
                    }
                }
                fill(ellipse(0,0,6,6),gold,2)
            }
        }
        if nap>0 {
            for sign:CGFloat in [-1,1] {
                local(cx+sign*32,168,nap) {
                    fill(ellipse(0,-3,14,10),fleece,3.2)
                    fill(ellipse(0,2,10,7),color(0x704c4b),2.6)
                    arc(0,8,0,6,0,5,1.8)
                }
            }
        }
        if nap>0.5 {
            for i in 0...1 {
                let u=(time*0.53+Double(i)*0.5).truncatingRemainder(dividingBy:1)
                let attr:[NSAttributedString.Key:Any]=[.font:NSFont.boldSystemFont(ofSize:18-6*u),
                    .foregroundColor:ink.withAlphaComponent(sin(.pi*u)),.strokeColor:NSColor.white,.strokeWidth:-4]
                ("Z" as NSString).draw(at:CGPoint(x:hx+56+16*u,y:hy-78-36*u),withAttributes:attr)
            }
        }
    }
}
