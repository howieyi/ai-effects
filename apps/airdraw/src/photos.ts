export type Photo = { id: string; createdAt: number; blob: Blob }

const store = 'photos'

function openAlbum(): Promise<IDBDatabase | null> {
  return new Promise<IDBDatabase | null>((resolve) => {
    const request = indexedDB.open('airdraw-album', 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: 'id' })
    request.onblocked = () => {
      blocked = true
      resolve(null)
    }
    request.onerror = () => resolve(null)
    request.onsuccess = () => {
      const db = request.result
      if (blocked) return db.close()
      db.onversionchange = () => db.close()
      resolve(db)
    }
  }).catch(() => null) // Missing API or denied storage access.
}

// A request can succeed and still be rolled back, e.g. when the disk is full.
function transact<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  operation: (table: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    tx.onabort = () => reject(tx.error ?? new Error('相册操作未完成'))
    const request = operation(tx.objectStore(store))
    tx.oncomplete = () => resolve(request.result)
  })
}

export class Photos {
  private album?: Promise<IDBDatabase | null>
  private available = false
  private temporary = new Map<string, Photo>()
  private lastCapture = 0

  // Check after list/add/restore. When false, prompt the user to download
  // temporary shots before closing the page.
  get persistent() {
    return this.available && this.temporary.size === 0
  }

  private async connect() {
    const db = await (this.album ??= openAlbum())
    this.available = !!db
    return db
  }

  async list(): Promise<Photo[]> {
    const db = await this.connect()
    const saved: Photo[] = db ? await transact(db, 'readonly', (table) => table.getAll()) : []
    const all = new Map(saved.map((p) => [p.id, p]))
    for (const [id, photo] of this.temporary) all.set(id, photo)
    return [...all.values()].sort((a, b) => b.createdAt - a.createdAt)
  }

  async add(blob: Blob): Promise<Photo> {
    const createdAt = (this.lastCapture = Math.max(Date.now(), this.lastCapture + 1))
    const id =
      crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
    const photo = { id, createdAt, blob }
    await this.restore(photo)
    return photo
  }

  async restore(photo: Photo): Promise<void> {
    const db = await this.connect()
    if (db) {
      try {
        await transact(db, 'readwrite', (table) => table.put(photo))
        this.temporary.delete(photo.id)
        return
      } catch {
        // Preserve this shot without evicting earlier ones on quota failure.
      }
    }
    this.temporary.set(photo.id, photo)
  }

  // Propagate durable read/delete errors. Never report successful deletion
  // by just removing an in-memory copy of a stored photo.
  async remove(id: string): Promise<void> {
    const db = await this.connect()
    if (db) await transact(db, 'readwrite', (table) => table.delete(id))
    else if (!this.temporary.has(id)) throw new Error('无法访问本地相册')
    this.temporary.delete(id)
  }
}
