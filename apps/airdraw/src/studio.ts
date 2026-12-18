import './studio.css'
import template from './studio.html?raw'
import {
  createIcons,
  ArrowLeft,
  Images,
  Aperture,
  Camera,
  Power,
  Film,
  ArrowUpRight,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
} from 'lucide'
import { Tracker } from './tracker'
import { Swipe } from './swipe'
import { Shutter, poses } from './shutter'
import { Photos, type Photo } from './photos'

const looks = [
  'none',
  'sepia(.35) saturate(1.22) contrast(1.08)',
  'hue-rotate(14deg) saturate(1.3) contrast(1.12)',
  'grayscale(1) contrast(1.2)',
]
const date = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function snapshot(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = video.videoWidth),
    h = (canvas.height = video.videoHeight)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(-1, 0, 0, 1, w, 0)
  ctx.filter = video.style.filter || 'none'
  ctx.drawImage(video, 0, 0, w, h)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/jpeg', 0.95),
  )
}

export function setupStudio() {
  document.body.insertAdjacentHTML('beforeend', template)
  createIcons({
    icons: {
      ArrowLeft,
      Images,
      Aperture,
      Camera,
      Power,
      Film,
      ArrowUpRight,
      LayoutGrid,
      ChevronLeft,
      ChevronRight,
      Download,
      Trash2,
    },
  })
  const root = document.querySelector<HTMLElement>('#studio')!
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!
  const wall = get<HTMLDialogElement>('wall')
  const video = get<HTMLVideoElement>('live')
  const shelf = get('shelf')
  const notice = get('photoNotice')
  const store = new Photos()
  const shutter = new Shutter()
  const swipe = new Swipe()
  const urls = new Map<string, string>()
  let photos: Photo[] = []
  let selected = 0
  let grid = false
  let timer = 0
  let busy = false
  let ready: Promise<void> | undefined
  let state: 'off' | 'loading' | 'live' = 'off'
  let generation = 0
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')

  function tell(text: string, undo?: () => void) {
    window.clearTimeout(timer)
    ;(wall.open ? wall : root).append(notice)
    notice.hidden = false
    notice.querySelector('span')!.textContent = text
    get('undoDelete').hidden = !undo
    get('undoDelete').onclick = () => {
      notice.hidden = true
      undo?.()
    }
    timer = window.setTimeout(() => (notice.hidden = true), undo ? 7000 : 3500)
  }
  function url(photo: Photo) {
    if (!urls.has(photo.id)) urls.set(photo.id, URL.createObjectURL(photo.blob))
    return urls.get(photo.id)!
  }
  function image(photo: Photo) {
    const img = new Image()
    img.src = url(photo)
    img.alt = date.format(photo.createdAt)
    img.draggable = false
    img.decoding = 'async'
    return img
  }
  function storageInfo() {
    const text = store.persistent
      ? '照片仅保存在此浏览器，不会上传'
      : '照片可能仅在本页可用，请及时下载'
    get('localNote').textContent = text
    get('wallNote').textContent =
      state === 'live' && store.persistent
        ? photos.length > 1 && !grid
          ? '🖐 张开手掌左右挥动翻页，收手后可再挥 · 拍摄已暂停'
          : '相机已开启 · 浏览时暂停拍摄'
        : text
  }
  function renderRoll() {
    get('total').textContent = String(photos.length)
    get('emptyRoll').hidden = !!photos.length
    get('browse').hidden = !photos.length
    get('filmstrip').replaceChildren(
      ...photos.slice(0, 12).map((photo, i) => {
        const btn = document.createElement('button')
        btn.append(image(photo))
        btn.onclick = () => openWall(i)
        return btn
      }),
    )
    storageInfo()
  }
  function display(next: number, fromSwipe = false) {
    if (!fromSwipe) swipe.reset()
    storageInfo()
    const count = photos.length
    selected = count ? (next + count) % count : 0
    const label = get('layout').querySelector('span')!
    label.textContent = grid ? '叠放' : '平铺'
    wall.classList.toggle('grid', grid)
    get('wallControls').hidden = !count || grid
    get('layout').hidden = count < 2
    get('noPhotos').hidden = !!count
    get('prevPhoto').hidden = get('nextPhoto').hidden = count < 2
    get('counter').textContent = selected + 1 + ' / ' + count
    Array.from(shelf.children).forEach((card, i) => {
      const el = card as HTMLButtonElement
      let offset = i - selected
      if (offset > count / 2) offset -= count
      if (offset < -count / 2) offset += count
      el.style.setProperty('--offset', String(Math.max(-3, Math.min(3, offset))))
      el.style.setProperty('--depth', String(Math.min(3, Math.abs(offset))))
      el.style.setProperty('--turn', String(Math.sign(offset)))
      el.style.zIndex = String(Math.max(0, 5 - Math.abs(offset)))
      el.classList.toggle('chosen', i === selected)
      el.classList.toggle('distant', Math.abs(offset) > 2)
      el.tabIndex = grid || i === selected ? 0 : -1
      el.setAttribute('aria-current', String(i === selected))
    })
  }
  function renderWall() {
    if (photos.length < 2) grid = false
    shelf.replaceChildren(
      ...photos.map((photo, i) => {
        const card = document.createElement('button')
        const img = image(photo)
        img.loading = 'lazy'
        img.onload = () => card.classList.toggle('portrait', img.naturalHeight > img.naturalWidth)
        const time = document.createElement('time')
        time.textContent = img.alt
        const index = document.createElement('b')
        index.textContent = '#' + String(photos.length - i).padStart(2, '0')
        card.append(img, time, index)
        card.onclick = () => {
          if (!grid && i === selected) {
            wall.classList.toggle('enlarged')
            return
          }
          grid = false
          display(i)
        }
        return card
      }),
    )
    display(selected)
    storageInfo()
  }
  function openWall(i: number) {
    selected = i
    grid = false
    notice.hidden = true
    wall.classList.remove('enlarged')
    renderWall()
    wall.showModal()
  }
  get('album').onclick = get('browse').onclick = () => openWall(0)
  get('wallBack').onclick = get('firstPhoto').onclick = () => wall.close()
  wall.onclose = () => {
    notice.hidden = true
  }
  get('layout').onclick = () => {
    wall.classList.remove('enlarged')
    grid = !grid
    display(selected)
    if (grid) shelf.children[selected]?.scrollIntoView({ block: 'nearest' })
  }
  get('prevPhoto').onclick = () => display(selected - 1)
  get('nextPhoto').onclick = () => display(selected + 1)
  let startX = 0
  let swiped = false
  shelf.onpointerdown = (e) => {
    startX = e.clientX
    swiped = false
  }
  shelf.onpointerup = (e) => {
    if (grid || Math.abs(e.clientX - startX) < 40) return
    swiped = true
    display(selected + (e.clientX < startX ? 1 : -1))
  }
  shelf.addEventListener(
    'click',
    (e) => {
      if (swiped) {
        e.stopPropagation()
        swiped = false
      }
    },
    true,
  )
  get('downloadPhoto').onclick = () => {
    const photo = photos[selected]
    if (!photo) return
    const link = document.createElement('a')
    link.href = url(photo)
    link.download = 'AirDraw-' + photo.createdAt + '.jpg'
    link.click()
  }
  get('deletePhoto').onclick = async () => {
    const photo = photos[selected]
    if (!photo || busy) return
    busy = true
    try {
      await store.remove(photo.id)
      photos = photos.filter((p) => p.id !== photo.id)
      URL.revokeObjectURL(url(photo))
      urls.delete(photo.id)
      selected = Math.min(selected, photos.length - 1)
      wall.classList.remove('enlarged')
      renderRoll()
      renderWall()
      tell('照片已删除', async () => {
        await store.restore(photo)
        photos.push(photo)
        photos.sort((a, b) => b.createdAt - a.createdAt)
        selected = photos.indexOf(photo)
        renderRoll()
        renderWall()
      })
    } catch {
      tell('删除失败，请重试')
    } finally {
      busy = false
    }
  }

  function flash() {
    if (reduce.matches) return
    get('exposure').animate([{ opacity: 0.85 }, { opacity: 0 }], {
      duration: 280,
      easing: 'ease-out',
    })
  }
  function print(photo: Photo) {
    if (reduce.matches || root.hidden || wall.open) return
    const img = image(photo)
    img.className = 'print-photo'
    root.append(img)
    const rect = img.getBoundingClientRect()
    const dest = get('filmstrip').firstElementChild!.getBoundingClientRect()
    const dx = dest.x + dest.width / 2 - rect.x - rect.width / 2
    const dy = dest.y + dest.height / 2 - rect.y - rect.height / 2
    img
      .animate(
        [
          { transform: 'scale(.8) rotate(-8deg)', opacity: 0 },
          { transform: 'scale(1) rotate(5deg)', opacity: 1, offset: 0.23 },
          { transform: 'scale(.99) rotate(4deg)', opacity: 1, offset: 0.53 },
          {
            transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.19) rotate(-4deg)',
            opacity: 0,
          },
        ],
        { duration: 1050, easing: 'ease-in-out' },
      )
      .finished.finally(() => img.remove())
  }
  async function capture() {
    if (
      state !== 'live' ||
      video.readyState < 2 ||
      busy ||
      wall.open ||
      document.hidden ||
      root.hidden
    )
      return
    busy = true
    try {
      const data = snapshot(video)
      flash()
      const blob = await data
      await ready
      const photo = await store.add(blob)
      photos.unshift(photo)
      renderRoll()
      get('filmstrip').scrollLeft = 0
      if (wall.open) {
        selected++
        renderWall()
      }
      print(photo)
      if (!store.persistent) tell('照片仅临时保存，请在关闭页面前下载')
    } catch {
      tell('拍照失败，请重试')
    } finally {
      busy = false
    }
  }
  get('snap').onclick = capture
  if (!('filter' in CanvasRenderingContext2D.prototype)) get('looks').hidden = true
  const filters = Array.from(get('looks').querySelectorAll('button'))
  filters.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        video.style.filter = looks[i]!
        filters.forEach((b) => b.setAttribute('aria-pressed', String(btn === b)))
      }),
  )

  const badge = get('meter').querySelector('span')!
  const symbols = Object.values(poses)
    .map(([symbol]) => symbol)
    .join('')
  for (const [symbol, name, hint] of Object.values(poses)) {
    const button = document.createElement('button')
    button.textContent = symbol + ' ' + name
    button.title = hint
    button.onclick = () => {
      get('poseHint').textContent = hint + '，保持半秒'
      for (const item of get('poseGuide').children)
        item.setAttribute('aria-pressed', String(item === button))
    }
    get('poseGuide').append(button)
  }
  function showPose(progress = 0, locked = false) {
    const current = shutter.pose && (progress || locked) ? poses[shutter.pose] : undefined
    const icon = current?.[0] ?? symbols
    const hint = locked
      ? '松开手势，再拍一张'
      : current
        ? current[1] + ' · 保持住…'
        : '保持半秒拍照'
    if (badge.textContent !== icon) badge.textContent = icon
    if (get('cue').textContent !== hint) get('cue').textContent = hint
    get('snap').style.setProperty('--progress', progress * 360 + 'deg')
  }
  function sync() {
    if (wall.open) storageInfo()
    const active = state === 'live'
    video.hidden = get('power').hidden = get('meter').hidden = get('shootControls').hidden = !active
    root.querySelector<HTMLElement>('.studio-intro')!.hidden = active
    get('startPhoto').querySelector('span')!.textContent =
      state === 'loading' ? '正在开启 · 取消' : '开启相机'
    showPose()
  }
  function stop(message?: string) {
    generation++
    tracker.stop()
    shutter.reset()
    state = 'off'
    sync()
    if (message) tell(message)
  }
  const tracker = new Tracker(
    video,
    (points, time, _frame, _state, second) => {
      if (state !== 'live' || document.hidden || root.hidden) return
      if (wall.open) {
        if (!grid && photos.length > 1) {
          // Switching between two palms can look like a large lateral swipe.
          if (second) return swipe.reset()
          const shift = swipe.update(points, time, video.videoWidth / video.videoHeight)
          if (shift) display(selected + shift, true)
        }
        return
      }
      const result = shutter.update(points, time, video.videoWidth / video.videoHeight, second)
      showPose(result.progress, result.locked)
      if (result.fire) void capture()
    },
    stop,
  )
  get('startPhoto').onclick = async () => {
    if (state !== 'off') return stop()
    const session = ++generation
    state = 'loading'
    sync()
    try {
      await tracker.start(true)
      if (session !== generation) return
      state = 'live'
      sync()
    } catch (error) {
      if (session === generation) stop(error instanceof Error ? error.message : '相机开启失败')
    }
  }
  get('power').onclick = () => stop()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) shutter.update([], performance.now(), 1)
  })
  document.addEventListener('keydown', (e) => {
    if (root.hidden) return
    if (wall.open) {
      if (!grid && e.key === 'ArrowLeft') display(selected - 1)
      if (!grid && e.key === 'ArrowRight') display(selected + 1)
    } else if (e.key === ' ' && !e.repeat && state === 'live') {
      e.preventDefault()
      void capture()
    }
  })
  get('backDraw').onclick = () => {
    stop()
    if (wall.open) wall.close()
    if (location.hash === '#photo')
      history.replaceState(null, '', location.pathname + location.search)
    root.hidden = true
    document.body.classList.remove('in-studio')
    document.getElementById('openStudio')!.focus()
  }
  return {
    get active() {
      return !root.hidden
    },
    open() {
      if (location.hash !== '#photo') history.replaceState(null, '', '#photo')
      root.hidden = false
      document.body.classList.add('in-studio')
      notice.hidden = true
      get('startPhoto').focus({ preventScroll: true })
      ready ??= store
        .list()
        .then((list) => {
          photos = list
          renderRoll()
          if (wall.open) renderWall()
        })
        .catch(() => tell('无法读取本地相册'))
    },
  }
}
