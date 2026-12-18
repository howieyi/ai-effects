import { afterEach, expect, it, vi } from 'vitest'
import { Photos } from '../src/photos'

afterEach(() => vi.unstubAllGlobals())

it('retains session shots in capture order when IndexedDB is unavailable', async () => {
  vi.stubGlobal('indexedDB', undefined)
  const album = new Photos()
  const [a, b] = await Promise.all([album.add(new Blob(['a'])), album.add(new Blob(['b']))])
  expect(album.persistent).toBe(false)
  expect(a.id).not.toEqual(b.id)
  expect(await album.list()).toEqual([b, a])
  await album.remove(a.id)
  expect(await album.list()).toEqual([b])
  await album.restore(a)
  expect(await album.list()).toEqual([b, a])
  expect(await (await album.list())[1]!.blob.text()).toEqual('a')
  await expect(album.remove('not-local')).rejects.toThrow()
})

it('handles a blocked open and closes a late connection', async () => {
  const request = { result: { close: vi.fn() }, onblocked: vi.fn(), onsuccess: vi.fn() }
  vi.stubGlobal('indexedDB', { open: () => request })
  const album = new Photos()
  const list = album.list()
  request.onblocked()
  expect(await list).toEqual([])
  request.onsuccess()
  expect(request.result.close).toHaveBeenCalledOnce()
  expect(album.persistent).toBe(false)
})

it('keeps failed writes in memory and propagates aborted reads and deletes', async () => {
  const db = {
    transaction() {
      const tx = {
        error: new Error('aborted'),
        onabort: vi.fn(),
        oncomplete: vi.fn(),
        objectStore: () => ({
          getAll: () => ({ result: [] }),
          put: () => ({ result: 'id' }),
          delete: () => ({ result: undefined }),
        }),
      }
      queueMicrotask(() => (abort ? tx.onabort() : tx.oncomplete()))
      return tx
    },
  }
  let abort = true
  const request = { result: db, onsuccess: vi.fn() }
  vi.stubGlobal('indexedDB', { open: () => request })
  const album = new Photos()
  const capture = album.add(new Blob(['kept']))
  request.onsuccess()
  const photo = await capture
  expect(album.persistent).toBe(false)
  await expect(album.remove(photo.id)).rejects.toThrow('aborted')
  await expect(album.list()).rejects.toThrow('aborted')
  abort = false
  expect(await album.list()).toEqual([photo])
  await album.restore(photo)
  expect(album.persistent).toBe(true)
})
