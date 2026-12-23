import AppKit

// Reuse the actual pet at every Finder resolution.
func writeIcons(to directory: URL) throws {
    for points in [16,32,128,256,512] {
        for density in [1,2] {
            let n = points*density
            let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,
                bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,
                colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
            let g = NSGraphicsContext(bitmapImageRep:rep)!
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = g
            g.cgContext.translateBy(x:0,y:CGFloat(n))
            g.cgContext.scaleBy(x:CGFloat(n)/200,y:-CGFloat(n)/200)
            NSColor(srgbRed:0.66,green:0.88,blue:0.81,alpha:1).setFill()
            NSBezierPath(roundedRect:CGRect(x:10,y:10,width:180,height:180),xRadius:40,yRadius:40).fill()
            g.cgContext.translateBy(x:-6,y:-8)
            drawLamb(time:0,gaze:.zero,reach:0,happy:false,holding:false,pose:.idle,
                     snack:0,facing:1,blend:1,sway:0,mouth:0)
            NSGraphicsContext.restoreGraphicsState()
            let suffix = density == 2 ? "@2x" : ""
            let file = directory.appendingPathComponent("icon_\(points)x\(points)\(suffix).png")
            try rep.representation(using:.png,properties:[:])!.write(to:file)
        }
    }
}
