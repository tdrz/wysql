import { GITHUB_REPO, NPM_PACKAGE } from './site.ts'

// The counts are 0 for as long as the repository or the package is not
// public (the lookups fail) and nothing is shown for a count of 0, so the
// counters appear on their own once there is something to count.

function toCount(value: unknown): number {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

export async function localStorageCache(
  key: string,
  ttl: number,
  valueCb: () => Promise<number>,
): Promise<number> {
  const now = new Date().getTime()
  try {
    const cachedItem = localStorage.getItem(key)
    if (cachedItem) {
      const cachedData = JSON.parse(cachedItem)
      if (now < cachedData.expiry) {
        return toCount(cachedData.value)
      }
    }
  } catch {
    // no usable cache: fetch the value
  }

  const value = await valueCb()
  // A count of 0 is not cached, to pick up the first one right away.
  if (value > 0) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ value, expiry: now + ttl * 1000 }),
      )
    } catch {
      // storage is full or disabled
    }
  }
  return value
}

async function fetchCount(
  url: string,
  field: string,
  currentCount?: number,
): Promise<number> {
  try {
    const resp = await fetch(url)
    if (resp.ok) {
      const data = await resp.json()
      return toCount(data?.[field])
    }
  } catch {
    // offline, blocked, rate limited, not published yet, ...
  }
  return toCount(currentCount)
}

export async function starCount(currentCount?: number) {
  const ttl = 3600 // 1 hour
  return localStorageCache('wysqlStarCount', ttl, async () => {
    return await fetchStarCount(currentCount)
  })
}

export async function fetchStarCount(currentCount?: number) {
  return fetchCount(
    `https://api.github.com/repos/${GITHUB_REPO}`,
    'stargazers_count',
    currentCount,
  )
}

export async function downloadCount(currentDownloadCount?: number) {
  const ttl = 3600 // 1 hour
  return localStorageCache('wysqlDownloadCount', ttl, async () => {
    return await fetchNpmJsDownloadCount(currentDownloadCount)
  })
}

export async function fetchNpmJsDownloadCount(currentCount?: number) {
  return fetchCount(
    `https://api.npmjs.org/downloads/point/last-week/${NPM_PACKAGE}`,
    'downloads',
    currentCount,
  )
}
