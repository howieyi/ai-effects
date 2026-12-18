import type { HandState } from './hands'

// Commands belong to the capture time, even if a worker replies after keyup.
export class PenControl {
  private held = false
  private changed = -Infinity
  private blocked = false
  private firstFist?: number
  private confirmed = false
  private lastFist = -Infinity

  private clearFist() {
    this.firstFist = undefined
    this.confirmed = false
    this.lastFist = -Infinity
  }

  reset(now: number) {
    this.held = this.blocked = false
    this.changed = now
    this.clearFist()
  }

  space(pressed: boolean, now: number) {
    if (pressed === this.held) return false
    this.held = pressed
    this.changed = now
    this.blocked = this.blocked || this.confirmed || this.firstFist !== undefined
    this.clearFist()
    return true
  }

  update(left: HandState['left'], time: number, keyboardOnly: boolean) {
    if (time < this.changed) return { down: false, reason: '切换前的帧' }
    if (this.held) {
      this.blocked = left === 'fist' || (this.blocked && left !== 'open')
      return { down: true, reason: '空格按住' }
    }
    if (keyboardOnly) return { down: false, reason: '空格松开' }
    if (left === 'open') {
      this.blocked = false
      this.clearFist()
      return { down: false, reason: '左手张开' }
    }
    if (this.blocked) return { down: false, reason: '请先张开左手' }
    if (time - this.lastFist > 100) this.clearFist()
    if (left === 'fist') {
      this.firstFist ??= time
      this.lastFist = time
      this.confirmed ||= time - this.firstFist >= 12
      return { down: this.confirmed, reason: this.confirmed ? '左手握拳' : '确认握拳中' }
    }
    // Bridge a brief occlusion, but never debounce an explicit open palm.
    if (this.confirmed && left === 'missing') return { down: true, reason: '左手短暂丢失' }
    this.clearFist()
    return { down: false, reason: left === 'missing' ? '未见左手' : '左手半握' }
  }
}
