import {useState} from 'react'
import {useQueryClient} from '@tanstack/react-query'
import {useLingui} from '@lingui/react/macro'
import {useTheme} from '#/alf'
import {
  downloadStickerPack,
  packKey,
  saveStickerPack,
  useStickerPack,
} from './stickerPack.web'

export function StickerPackSettings() {
  const {t: l} = useLingui()
  const {palette} = useTheme()
  const {data: pack} = useStickerPack()
  const client = useQueryClient()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function change(source: string | null) {
    setBusy(true)
    setMessage('')
    try {
      const next = source === null ? null : await downloadStickerPack(source)
      await saveStickerPack(next)
      client.setQueryData(packKey, next)
      setUrl('')
      setMessage(
        next ? l`Pack installed on this device.` : l`Using default stickers.`,
      )
    } catch (error) {
      setMessage(
        error instanceof TypeError
          ? l`Check the HTTPS URL and make sure the host allows cross-origin downloads.`
          : error instanceof Error
            ? error.message
            : l`Could not update the sticker pack.`,
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section
      className="ce-pack-settings"
      aria-labelledby="ce-pack-title"
      style={{color: palette.contrast_900, borderColor: palette.contrast_200}}>
      <h2 id="ce-pack-title">{l`Sticker packs`}</h2>
      <p>{l`Choose the sticker art you see on this device. Other people see their own set.`}</p>
      {pack && (
        <div className="ce-installed-pack">
          <strong>{pack.name}</strong>
          <button
            type="button"
            disabled={busy}
            onClick={() => void change(pack.url)}>{l`Refresh pack`}</button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void change(null)}>{l`Remove pack`}</button>
        </div>
      )}
      <form
        onSubmit={e => {
          e.preventDefault()
          void change(url)
        }}>
        <label htmlFor="ce-pack-url">{l`Pack URL`}</label>
        <div>
          <input
            id="ce-pack-url"
            type="url"
            required
            value={url}
            onChange={e => setUrl(e.currentTarget.value)}
            placeholder="https://example.org/stickers/pack.json"
          />
          <button type="submit" disabled={busy || !url.trim()}>
            {pack ? l`Replace pack` : l`Add from URL`}
          </button>
        </div>
      </form>
      <p role="status">{busy ? l`Updating stickers…` : message}</p>
      <a href="/developers/decorations">{l`Make a sticker pack or support Witchsky decorations`}</a>
    </section>
  )
}
