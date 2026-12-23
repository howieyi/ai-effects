// Offline sprite export. Compile with the original native drawing files.
// Keep the site build platform-independent by checking in the generated sheet.
import AppKit
let scale = 1.5
let atlas = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:2880, pixelsHigh:3990,
    bitsPerSample:8, samplesPerPixel:4, hasAlpha:true, isPlanar:false,
    colorSpaceName:.deviceRGB, bytesPerRow:0, bitsPerPixel:0)!
let context = NSGraphicsContext(bitmapImageRep:atlas)!.cgContext
NSGraphicsContext.current = NSGraphicsContext(cgContext:context,flipped:true)
context.translateBy(x:0,y:3990)
context.scaleBy(x:scale,y:-scale)
for mode in 0..<7 {
    for index in 0..<16 {
        context.saveGState()
        context.translateBy(x:CGFloat(index%8)*240,y:CGFloat(mode*2+index/8)*190)
        context.clip(to:CGRect(x:0,y:0,width:240,height:190))
        let t = Double(index)/16
        let angle = t * 2 * Double.pi
        if mode == 5 || mode == 6 {
            let flight = mode == 6 ? sin(t * Double.pi) : 0
            WalkFrame(distance:t*Stride.length,turn:1,facing:1,time:t*0.7,
                      look:0,load:mode==5 ? 1:0,air:flight,pitch:(2*t-1)*flight).paint()
        } else {
            drawCat(time:t*2.4,gaze:CGPoint(x:sin(angle),y:0),reach:0,
                    happy:mode==1,holding:mode==2,
                    pose:mode==3 ? .sleep : mode==4 ? .lifted : .idle,
                    phase:t/0.42,sway:0.55*sin(angle))
        }
        context.restoreGState()
    }
}
try atlas.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:CommandLine.arguments[1]))
