interface CacheEntry<T> {
  data: T
  fetchedAt: number
}

const store = new Map<string, CacheEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()
const versions = new Map<string, number>()

export async function cached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  force = false,
): Promise<T> {
  const now = Date.now()
  const entry = store.get(key) as CacheEntry<T> | undefined

  if (!force && entry && now - entry.fetchedAt < ttlMs) {
    return entry.data
  }

  if (!force) {
    const pending = inflight.get(key)
    if (pending) return pending as Promise<T>
  }

  const version = (versions.get(key) ?? 0) + 1
  versions.set(key, version)

  const promise = loader()
    .then((data) => {
      if (versions.get(key) === version) {
        store.set(key, { data, fetchedAt: Date.now() })
      }
      return data
    })
    .finally(() => {
      if (inflight.get(key) === promise) {
        inflight.delete(key)
      }
    })

  inflight.set(key, promise)
  return promise
}

export function invalidate(key: string): void {
  store.delete(key)
  versions.set(key, (versions.get(key) ?? 0) + 1)
}

export function clearCache(): void {
  store.clear()
  inflight.clear()
  versions.clear()
}
