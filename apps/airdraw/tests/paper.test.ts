import { afterEach, expect, it, vi } from 'vitest'
import { Paper } from '../src/paper'

afterEach(() => vi.unstubAllGlobals())

function setup() {
  const makeCanvas = () => {
    const ctx = {
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      quadraticCurveTo: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      resetTransform: vi.fn(),
      setTransform: vi.fn(),
      getTransform: vi.fn(),
      scale: vi.fn(),
    }
    const el = {
      width: 800,
      height: 600,
      clientWidth: 800,
      clientHeight: 600,
      style: {},
      hidden: false,
      setAttribute: vi.fn(),
      after: vi.fn(),
      getContext: () => ctx,
      toBlob: vi.fn(),
    }
    Object.assign(ctx, { canvas: el })
    return el
  }
  vi.stubGlobal('document', { createElement: makeCanvas })
  vi.stubGlobal('devicePixelRatio', 1)
  const canvas = makeCanvas()
  const paper = new Paper(canvas as unknown as HTMLCanvasElement)
  paper.resize()
  return { paper, canvas, ctx: canvas.getContext() }
}

it('draws fast samples immediately without re-copying the canvas until lift', () => {
  const { paper, ctx } = setup()
  for (let i = 0; i < 30; i++) paper.draw({ x: i * 20, y: 50 }, 'black', 4, 0.65)
  expect(ctx.lineTo).toHaveBeenLastCalledWith(580, 50)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  paper.lift()
  expect(ctx.drawImage).toHaveBeenCalledOnce()
  paper.edit('undo')
  expect(paper.hasInk).toBe(false)
})

it('keeps preview out of the drawing and excludes erasers', () => {
  const { paper, canvas, ctx } = setup()
  const preview = [{ x: 90, y: 10 }]
  paper.draw({ x: 10, y: 10 }, 'black', 5)
  paper.preview(preview)
  const layer = canvas.after.mock.calls[0]![0]
  expect(layer.getContext().lineTo).toHaveBeenCalledWith(90, 10)
  expect(ctx.lineTo).toHaveBeenCalledOnce()
  paper.preview([])
  expect(layer.hidden).toBe(true)
  paper.preview(preview)
  paper.draw({ x: 15, y: 10 }, 'black', 5)
  expect(layer.hidden).toBe(true)
  paper.preview(preview)
  paper.save()
  expect(layer.hidden).toBe(true)
  paper.lift()
  paper.draw({ x: 20, y: 10 }, '', 10)
  paper.preview(preview)
  expect(layer.hidden).toBe(true)
  paper.edit('undo')
  expect(ctx.lineTo).not.toHaveBeenCalledWith(90, 10)
})
