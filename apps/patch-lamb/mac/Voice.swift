import AVFAudio
import Foundation

final class LambVoice {
    enum Cue: String, CaseIterable { case pet, lift, `catch` }
    private var clips: [Cue: AVAudioPlayer] = [:]
    private var active: AVAudioPlayer?
    private var previous: Cue?
    private var next = 0.0
    private var opening: CGFloat = 0
    private let checking = CommandLine.arguments.contains("--check")
    private(set) var enabled = !UserDefaults.standard.bool(forKey: "muteLamb")
    var quiet = false { didSet { if quiet { stop() } } }

    init() {
        for cue in Cue.allCases {
            guard let url = Bundle.main.url(forResource:cue.rawValue,withExtension:"wav"),
                  let player = try? AVAudioPlayer(contentsOf:url) else { continue }
            player.isMeteringEnabled = true
            player.enableRate = true
            clips[cue] = player
        }
    }

    func toggle() {
        enabled.toggle()
        if !checking { UserDefaults.standard.set(!enabled,forKey:"muteLamb") }
        if !enabled { stop() }
    }

    private func stop() {
        active?.stop()
        active = nil
        next = 0
        opening = 0
    }

    @discardableResult
    func play(_ cue: Cue, manual: Bool = false) -> Bool {
        let now = ProcessInfo.processInfo.systemUptime
        guard enabled, !quiet, let player = clips[cue],
              manual || (now >= next && active?.isPlaying != true) else { return false }
        if manual { stop() }
        player.currentTime = 0
        player.volume = checking ? 0 : (cue == .pet ? 0.46 : 0.32)
        player.rate = Float.random(in:0.97...1.04)
        guard player.play() else { return false }
        active = player
        previous = cue
        next = now+3.5
        return true
    }

    func bleat() {
        play(previous == .lift ? .catch : .lift,manual:true)
    }

    func mouth(_ dt: Double) -> CGFloat {
        var level: CGFloat = 0
        if let player = active, player.isPlaying, previous != .pet {
            player.updateMeters()
            level = CGFloat(min(1,max(0,(player.averagePower(forChannel:0)+45)/29)))
        }
        opening += (level-opening)*(1-exp(-dt*23))
        return opening
    }

    func verify() {
        precondition(checking && clips.count == Cue.allCases.count)
        let original = enabled
        if !enabled { toggle() }
        for cue in Cue.allCases {
            precondition(play(cue,manual:true))
            RunLoop.current.run(until:Date(timeIntervalSinceNow:0.12))
            precondition(active!.currentTime > 0 && active!.duration > 0.6)
            precondition(!play(cue))
        }
        quiet = true
        precondition(active == nil && !play(.lift,manual:true))
        quiet = false
        toggle()
        precondition(!play(.pet))
        if original { toggle() }
        print("OK: 3 bundled clips, silent playback, cooldown, quiet, mute")
    }
}
