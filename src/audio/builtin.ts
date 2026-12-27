import { voiceKey } from './voiceKey.ts'

/** The sound files that come with the app. Each is downloaded once and then kept on the phone. */
export interface BuiltInVoice {
  /** An address that plays this sentence, or null when there is no sound file for it. */
  file(text: string, tag: string): Promise<string | null>
  has(tag: string): Promise<boolean>
  /** How many bytes all the files of a language take. */
  size(tag: string): Promise<number>
  /** Keeps every file of a language on the phone. Returns how many could not be fetched. */
  keep(tag: string, progress: (done: number, total: number) => void): Promise<number>
}

/** What public/voice/<lang>.json holds. */
interface List {
  version: number
  bytes: number
  keys: string[]
}

interface Tools {
  get?: typeof fetch
  caches?: CacheStorage
  address?: (blob: Blob) => Promise<string>
}

const NONE: List = { version: 0, bytes: 0, keys: [] }

export function createBuiltIn({
  get = (...request) => fetch(...request),
  caches = globalThis.caches,
  address = async (blob) => URL.createObjectURL(blob),
}: Tools = {}): BuiltInVoice {
  const lists = new Map<string, Promise<List>>()
  const addresses = new Map<string, string>()
  const language = (tag: string) => tag.split(/[-_]/)[0]
  const path = (lang: string, key: string, list: List) => `voice/${lang}/${key}.m4a?v=${list.version}`
  const store = async () => (caches ? await caches.open('mozhi-voice').catch(() => null) : null)

  function listOf(lang: string): Promise<List> {
    let list = lists.get(lang)
    if (!list) {
      list = get(`voice/${lang}.json`)
        .then(async (response) => (response.ok ? ((await response.json()) as List) : NONE))
        .catch(() => {
          // Offline, most likely: ask again next time.
          lists.delete(lang)
          return NONE
        })
      lists.set(lang, list)
    }
    return list
  }

  /** The file from the phone's store, or else from the network and then into the store. */
  async function fetched(url: string): Promise<Response | null> {
    const kept = await store()
    const have = await kept?.match(url)
    if (have) return have
    const response = await get(url).catch(() => null)
    if (!response?.ok) return null
    // A full store is no reason to stay silent.
    await kept?.put(url, response.clone()).catch(() => {})
    return response
  }

  return {
    async file(text, tag) {
      const lang = language(tag)
      const list = await listOf(lang)
      const key = voiceKey(text)
      if (!list.keys.includes(key)) return null
      const url = path(lang, key, list)
      let found = addresses.get(url)
      if (!found) {
        const response = await fetched(url)
        if (!response) return null
        found = await address(await response.blob())
        addresses.set(url, found)
      }
      return found
    },
    has: async (tag) => (await listOf(language(tag))).keys.length > 0,
    size: async (tag) => (await listOf(language(tag))).bytes,
    async keep(tag, progress) {
      const lang = language(tag)
      const list = await listOf(lang)
      let missed = 0
      let done = 0
      let next = 0
      // A few at a time: much quicker than one by one, and still gentle on a slow connection.
      const worker = async () => {
        while (next < list.keys.length) {
          if (!(await fetched(path(lang, list.keys[next++], list)))) missed++
          progress(++done, list.keys.length)
        }
      }
      await Promise.all(Array.from({ length: 6 }, worker))
      return missed
    },
  }
}
