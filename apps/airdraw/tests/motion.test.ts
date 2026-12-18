import { afterEach, expect, it, vi } from 'vitest'
import { Motion } from '../src/motion'

afterEach(() => vi.unstubAllGlobals())

const video = { videoWidth: 640, videoHeight: 480 } as HTMLVideoElement
const tip = { x: 0.5, y: 0.5 }

function setup() {
  const frame = new Uint8Array(160 * 120).fill(45)
  const ctx = {
    canvas: { width: 0, height: 0 },
    drawImage: vi.fn(),
    getImageData(x: number, y: number, w: number, h: number) {
      const data = new Uint8ClampedArray(4 * w * h)
      for (let i = 0; i < w * h; i++) {
        const value = frame[(Math.floor(i / w) + y) * 160 + x + (i % w)]!
        data.fill(value, i * 4, i * 4 + 3)
      }
      return { data }
    },
  }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
  function render(...positions: [number, number][]) {
    frame.fill(45)
    for (const [x, y] of positions) {
      for (let j = -3; j <= 6; j++)
        for (let i = -3; i <= 3; i++)
          if (j > 0 || i * i + j * j <= 10) frame[(y + j) * 160 + x + i] = 165 + 5 * i + 3 * j
    }
  }
  render([80, 60])
  const motion = new Motion()
  motion.observe(video, tip, 0.15, 0)
  return { motion, render, ctx }
}

it('tracks a rapid translation through two missing frames, including a turn', () => {
  const { motion, render } = setup()
  render([103, 51])
  expect(motion.predict(video, 33)).toEqual({ x: 103 / 160, y: 51 / 120 })
  render([99, 32])
  expect(motion.predict(video, 66)).toEqual({ x: 99 / 160, y: 32 / 120 })
  expect(motion.predict(video, 201)).toBeNull()
})

it('rejects identical candidates even when the velocity prior favors one', () => {
  const { motion, render } = setup()
  render([87, 60])
  motion.observe(video, { x: 87 / 160, y: 0.5 }, 0.15, 33)
  render([94, 60], [69, 63])
  expect(motion.predict(video, 66)).toBeNull()
  render()
  expect(motion.predict(video, 99)).toBeNull()
})

it('rejects blank reference frames, edge clipping, resized video and reset', () => {
  const { motion, render } = setup()
  render()
  motion.observe(video, tip, 0.15, 33)
  expect(motion.predict(video, 66)).toBeNull()
  render([80, 60])
  motion.observe(video, { x: 0, y: 0.5 }, 0.15, 100)
  expect(motion.predict(video, 133)).toBeNull()
  motion.observe(video, tip, 0.15, 166)
  expect(motion.predict({ videoWidth: 720, videoHeight: 1280 } as HTMLVideoElement, 199)).toBeNull()
  motion.observe(video, tip, 0.15, 222)
  motion.reset()
  expect(motion.predict(video, 255)).toBeNull()
})

it('does not interrupt the drawing pipeline when video readback fails', () => {
  const { motion, ctx } = setup()
  ctx.drawImage.mockImplementation(() => {
    throw Error('Video unavailable')
  })
  expect(motion.predict(video, 33)).toBeNull()
  motion.observe(video, tip, 0.15, 66)
  expect(motion.predict(video, 99)).toBeNull()
})
