import {useQuery} from '@tanstack/react-query'
import {createStore, del, get, set} from 'idb-keyval'
import {z} from 'zod'
import {stickerIds} from './model'

type StickerId = (typeof stickerIds)[number]
type Artwork = {poster: string; gif?: string}
export type StickerPack = {
  name: string
  url: string
  stickers: Partial<Record<StickerId, Artwork>>
}
const manifestSchema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(80),
  stickers: z.record(
    z.string(),
    z.object({poster: z.string().min(1), gif: z.string().min(1).optional()}),
  ),
})
const store = createStore('ceesky-sticker-packs', 'packs')
export const packKey = ['ceesky', 'local-sticker-pack'] as const
export function useStickerPack() {
  return useQuery({
    queryKey: packKey,
    queryFn: async () => (await get<StickerPack>('active', store)) ?? null,
    networkMode: 'always',
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
    retry: false,
  })
}
export async function saveStickerPack(pack: StickerPack | null) {
  if (pack) await set('active', pack, store)
  else await del('active', store)
}

function httpsUrl(path: string, base?: URL) {
  const url = new URL(path, base)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (base && url.origin !== base.origin)
  ) {
    throw new Error('Use HTTPS and keep all images on the manifest’s origin.')
  }
  return url
}

async function download(url: URL, limit: number, signal: AbortSignal) {
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
  })
  if (!response.ok || !response.body)
    throw new Error('A pack file could not be downloaded.')
  const reader = response.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  while (true) {
    const {done, value} = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new Error('This pack exceeds the download size limit.')
    }
    chunks.push(new Uint8Array(value))
  }
  return new Blob(chunks)
}

async function decodeArtwork(blob: Blob, gif: boolean) {
  const bytes = new DataView(await blob.slice(0, 24).arrayBuffer())
  const png =
    !gif &&
    bytes.byteLength === 24 &&
    bytes.getUint32(0) === 0x89504e47 &&
    bytes.getUint32(4) === 0x0d0a1a0a &&
    bytes.getUint32(12) === 0x49484452
  const signature = String.fromCharCode(
    ...new Uint8Array(bytes.buffer, 0, Math.min(6, bytes.byteLength)),
  )
  if (
    !png &&
    !(gif && bytes.byteLength >= 10 && ['GIF87a', 'GIF89a'].includes(signature))
  )
    throw new Error('Use a PNG poster and an optional animated GIF.')
  const width = gif ? bytes.getUint16(6, true) : bytes.getUint32(16)
  const height = gif ? bytes.getUint16(8, true) : bytes.getUint32(20)
  if (!width || !height || width > 512 || height > 512)
    throw new Error('Sticker images must be at most 512 × 512 pixels.')
  const src = URL.createObjectURL(
    blob.slice(0, blob.size, gif ? 'image/gif' : 'image/png'),
  )
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    if (!gif) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Could not prepare this poster.')
      context.drawImage(image, 0, 0)
      return canvas.toDataURL('image/png')
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result
        if (typeof result !== 'string') {
          reject(new Error('Could not read this GIF.'))
          return
        }
        resolve(result)
      }
      reader.onerror = () => reject(new Error('Could not read this GIF.'))
      reader.readAsDataURL(blob.slice(0, blob.size, 'image/gif'))
    })
  } finally {
    URL.revokeObjectURL(src)
  }
}

export async function downloadStickerPack(path: string): Promise<StickerPack> {
  const url = httpsUrl(path.trim())
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60000)
  try {
    const manifest = await download(url, 32768, controller.signal)
    const parsed = manifestSchema.safeParse(JSON.parse(await manifest.text()))
    if (!parsed.success)
      throw new Error('This is not a version 1 sticker pack.')
    const {name, stickers} = parsed.data
    const ids = stickerIds.filter(id => Object.hasOwn(stickers, id))
    if (!ids.length)
      throw new Error('The pack needs at least one recognized sticker ID.')
    const pack: StickerPack = {name, url: url.href, stickers: {}}
    let remaining = 8 * 1024 * 1024
    async function asset(file: string, gif: boolean) {
      const blob = await download(
        httpsUrl(file, url),
        Math.min(remaining, 1024 * 1024),
        controller.signal,
      )
      remaining -= blob.size
      return decodeArtwork(blob, gif)
    }
    for (const id of ids) {
      const entry = stickers[id]
      const poster = await asset(entry.poster, false)
      pack.stickers[id] = {
        poster,
        gif: entry.gif ? await asset(entry.gif, true) : undefined,
      }
    }
    return pack
  } finally {
    clearTimeout(timeout)
    controller.abort()
  }
}
