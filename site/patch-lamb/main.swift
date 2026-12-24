// Re-export the atlas and cover from the native artwork at the repository root:
// swiftc -swift-version 5 apps/patch-lamb/mac/{LambArt,Walk}.swift site/patch-lamb/main.swift -o /tmp/lamb-export && /tmp/lamb-export
import AppKit

func eased(_ t: Double) -> Double {
    let a = min(1, max(0,t))
    return a*a*(3-2*a)
}

func export(_ path:String, _ width:Int, _ height:Int, _ draw:(CGContext)->Void) throws {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:width, pixelsHigh:height, bitsPerSample:8,
        samplesPerPixel:4, hasAlpha:true, isPlanar:false, colorSpaceName:.deviceRGB, bytesPerRow:0, bitsPerPixel:0)!
    let ctx=NSGraphicsContext(bitmapImageRep:bitmap)!.cgContext
    NSGraphicsContext.current=NSGraphicsContext(cgContext:ctx, flipped:true)
    ctx.translateBy(x:0,y:CGFloat(height))
    ctx.scaleBy(x:1,y:-1)
    draw(ctx)
    try bitmap.representation(using:path.hasSuffix(".jpg") ? .jpeg : .png,properties:[.compressionFactor:0.93])!
        .write(to:URL(fileURLWithPath:path))
}

func pose(_ row:Int, _ t:Double) {
    if row == 5 {
        WalkFrame(distance:t*Stride.length,turn:1,facing:1,time:t*0.7,look:0).paint()
    } else {
        drawLamb(time:t*2.4,gaze:CGPoint(x:sin(2*t*Double.pi),y:0),reach:0,
                 happy:row==1 || row==2,holding:false,pose:row==3 ? .sleep : row==4 ? .lifted : .idle,
                 snack:row==2 ? 3*(1-t):0,facing:1,blend:1,sway:row==4 ? 0.65*sin(2*t*Double.pi):0,mouth:0)
    }
}

try export("site/patch-lamb/poses.png",2880,3420) { ctx in
    ctx.scaleBy(x:1.5,y:1.5)
    for row in 0..<6 {
        for frame in 0..<16 {
            ctx.saveGState()
            ctx.translateBy(x:CGFloat(frame%8)*240,y:CGFloat(row*2+frame/8)*190)
            ctx.clip(to:CGRect(x:0,y:0,width:240,height:190))
            pose(row, Double(frame)/16)
            ctx.restoreGState()
        }
    }
}

try export("site/img/gallery-patch-lamb.jpg",1440,810) { ctx in
    let ink=NSColor(srgbRed:0.17,green:0.13,blue:0.2,alpha:1)
    let cream=NSColor(srgbRed:1,green:0.98,blue:0.91,alpha:1)
    let mint=NSColor(srgbRed:0.52,green:0.79,blue:0.66,alpha:1)
    let sky=NSColor(srgbRed:0.79,green:0.94,blue:0.79,alpha:1)
    NSGradient(starting:sky,ending:mint)!.draw(in:CGRect(x:0,y:0,width:1440,height:810),angle:68)
    ink.withAlphaComponent(0.12).setFill()
    for x in stride(from:0,to:1440,by:28) {
        for y in stride(from:0,to:810,by:28) {ctx.fillEllipse(in:CGRect(x:x,y:y,width:3,height:3))}
    }
    func text(_ title:String, _ x:CGFloat, _ y:CGFloat, _ size:CGFloat, _ color:NSColor) {
        let attrs:[NSAttributedString.Key:Any]=[.font:NSFont.systemFont(ofSize:size, weight:.black),.foregroundColor:color]
        let str=title as NSString
        str.draw(at:CGPoint(x:x-str.size(withAttributes:attrs).width/2,y:y),withAttributes:attrs)
    }
    text("PATCH OS    /    棉花羊",185,33,19,ink)
    text("PATCH LAMB",720,87,126,ink.withAlphaComponent(0.35))
    text("PATCH LAMB",720,81,126,cream)
    let window=NSBezierPath(roundedRect:CGRect(x:270,y:628,width:900,height:255),xRadius:21,yRadius:21)
    cream.setFill();window.fill();ink.setStroke();window.lineWidth=4;window.stroke()
    text("棉花的工作台",1062,644,21,ink)
    ctx.stroke(CGRect(x:270,y:695,width:900,height:1))
    for (i,c) in [NSColor.systemPink,NSColor.orange,mint].enumerated() {
        c.setFill()
        ctx.fillEllipse(in:CGRect(x:304+i*25,y:655,width:15,height:15))
        ctx.strokeEllipse(in:CGRect(x:304+i*25,y:655,width:15,height:15))
    }
    mint.setFill()
    for (i,w) in [410,580,285].enumerated() {
        NSBezierPath(roundedRect:CGRect(x:312,y:716+i*34,width:w,height:12),xRadius:6,yRadius:6).fill()
    }
    ctx.translateBy(x:720-120*2.55,y:628-177*2.55)
    ctx.scaleBy(x:2.55,y:2.55)
    pose(2,0.15)
}
