import {ArrowShareRight_Stroke2_Corner2_Rounded as Share} from '#/components/icons/ArrowShareRight'
import {ChainLink_Stroke2_Corner0_Rounded as Chain} from '#/components/icons/ChainLink'
import {Repost_Stroke2_Corner2_Rounded as Repost} from '#/components/icons/Repost'
import {Bookmark_Stroke2_Corner0_Rounded as Bookmark} from '#/components/icons/Bookmark'
import {Heart2_Stroke2_Corner0_Rounded as Heart} from '#/components/icons/Heart2'
import {DotGrid3x1_Stroke2_Corner0_Rounded as More} from '#/components/icons/DotGrid'
import {Reply_Stroke2_Corner0_Rounded as Reply} from '#/components/icons/Reply'
import {
  createContext,
  useContext,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PropsWithChildren,
  type RefObject,
} from 'react'
import {createPortal, flushSync} from 'react-dom'
import {useWindowDimensions} from 'react-native'
import {type ModerationDecision} from '@bsky/sdk/moderation'
import {useLingui} from '@lingui/react/macro'
import {type Alf, Context as AlfContext} from '#/alf'
import {useAutoplayDisabled} from '#/state/preferences/autoplay'
import {
  type PostDraft,
  type PostAction,
} from '#/view/com/composer/state/composer'
import {
  animatedStickers,
  colorFor,
  darkInk,
  effects,
  empty,
  hasDecoration,
  parseTags,
  presetColors,
  readDecoration,
  stickerIds,
  type Decoration,
  type Effect,
} from './model'
import {useStickerPack} from './stickerPack.web'
import {placeNearText, rowPosition} from './stickerPlacement'

const fonts = {storybook: 'Georgia, serif', terminal: 'ui-monospace, monospace'}
const labels = {
  orbit: 'Saturn',
  disc: 'CD-ROM',
  cursor: 'Cursor',
  spark: 'Glint',
  flame: 'Flame',
  disk: 'Floppy',
  possum: 'Possum',
  frog: 'Pond Pal',
  jelly: 'Moon Jelly',
  pigeon: 'City Pigeon',
  moth: 'Luna Moth',
  shrimp: 'Shrimp',
  boxcat: 'Box Cat',
  kickflip: 'Kickflip',
  highfive: 'High Five',
  micdrop: 'Mic Drop',
  yoyo: 'Yo-Yo',
  airmail: 'Air Mail',
  sleepycrt: 'Sleepy CRT',
  dialup: 'Dial-Up',
  hourglass: 'Hourglass',
  zipfile: 'Zip It',
  trackball: 'Trackball',
  popup: 'Error!',
  potion: 'Mana Potion',
  lavalamp: 'Lava Lamp',
  shredbones: 'Shred Bones',
  flagger: 'Flag Duty',
  poptoast: 'Pop Toast',
  discobones: 'Disco Bones',
  jackhammer: 'Jackhammer',
  saucer: 'Close Encounter',
}
const keywords: Partial<Record<keyof typeof labels, string>> = {
  orbit: 'planet space',
  disc: 'computer compact disc',
  disk: 'computer floppy disk save',
  sleepycrt: 'computer monitor',
  dialup: 'computer modem internet',
  popup: 'computer window',
  trackball: 'computer mouse',
  shredbones: 'skeleton guitar rock',
  discobones: 'skeleton dance disco',
  flagger: 'construction worker road flag',
  jackhammer: 'construction worker drill',
  saucer: 'ufo alien space',
}
type Mode = 'design' | 'plain' | 'write'
type Tab = 'stickers' | 'style' | 'tags'
type StickerId = (typeof stickerIds)[number]
const stickerDragType = 'application/x-ceesky-sticker'
type Placement = {add: (id: StickerId) => void}
const Work = createContext<{
  placement: RefObject<Placement | null>
  open: boolean
  setOpen: (v: boolean) => void
  mode: Mode
  setMode: (v: Mode) => void
  defaultArt: boolean
  setDefaultArt: (value: boolean) => void
  tab: Tab
  setTab: (v: Tab) => void
  selected: number | null
  select: (v: number | null) => void
  wide: boolean
  split: boolean
  setSplit: (v: boolean) => void
  sidePane: HTMLDivElement | null
} | null>(null)
export function Workbench({children}: PropsWithChildren) {
  const placement = useRef<Placement | null>(null)
  const [open, setOpen] = useState(false),
    [mode, setMode] = useState<Mode>('design'),
    [tab, setTab] = useState<Tab>('stickers'),
    [selected, select] = useState<number | null>(null)
  const wide = useWindowDimensions().width >= 1000
  const [defaultArt, setDefaultArt] = useState(false)
  const [split, setSplit] = useState(false)
  const [sidePane, setSidePane] = useState<HTMLDivElement | null>(null)
  const showSidePane = open && wide && split
  return (
    <Work.Provider
      value={{
        placement,
        open,
        setOpen,
        mode,
        setMode,
        defaultArt,
        setDefaultArt,
        tab,
        setTab,
        selected,
        select,
        wide,
        split,
        setSplit,
        sidePane,
      }}>
      <div className="ce-workbench" data-split={showSidePane}>
        {children}
        {showSidePane && <div className="ce-side-pane" ref={setSidePane} />}
      </div>
    </Work.Provider>
  )
}
export function DecorateButton() {
  const w = useContext(Work)!,
    {t: l} = useLingui()
  return (
    <>
      <button
        type="button"
        className="ce-decorate"
        aria-expanded={w.open}
        onClick={() => {
          w.setOpen(!w.open)
          w.setMode('design')
          w.select(null)
        }}>
        <span aria-hidden="true">✦ </span>
        {l`Decorate`}
      </button>
      {w.open && w.wide && (
        <button
          type="button"
          className="ce-layout-toggle"
          aria-pressed={w.split}
          onClick={() => w.setSplit(!w.split)}>{l`Side by side`}</button>
      )}
    </>
  )
}
export function effectText(
  text: string,
  offset: number,
  ranges: Decoration['ranges'],
) {
  if (!ranges?.length || !text) return text
  const pieces: React.ReactNode[] = []
  let cursor = 0
  for (const r of ranges) {
    const start = Math.max(cursor, 0, r.start - offset),
      end = Math.min(text.length, r.end - offset)
    if (end <= start) continue
    pieces.push(
      text.slice(cursor, start),
      <span className={'ce-' + r.effect} key={start}>
        {r.effect === 'marquee' ? (
          <span>{text.slice(start, end)}</span>
        ) : (
          text.slice(start, end)
        )}
      </span>,
    )
    cursor = end
  }
  if (!pieces.length) return text
  pieces.push(text.slice(cursor))
  return pieces
}
function StickerImage({
  id,
  defaultArt = false,
}: {
  id: (typeof stickerIds)[number]
  defaultArt?: boolean
}) {
  const autoplayDisabled = useAutoplayDisabled()
  const {data: pack} = useStickerPack()
  const path = '/ceesky-stickers/v1/' + id
  const art = !defaultArt ? pack?.stickers[id] : undefined
  const gif = art
    ? art.gif
    : animatedStickers.has(id)
      ? path + '.gif'
      : undefined
  const poster = (
    <img src={art?.poster ?? path + '.png'} alt="" draggable={false} />
  )
  if (!gif || autoplayDisabled) return poster
  return (
    <picture>
      <source
        media="(prefers-reduced-motion: no-preference)"
        srcSet={gif}
        type="image/gif"
      />
      {poster}
    </picture>
  )
}
function StickerLayer({
  value,
  change,
  selected,
  select,
  defaultArt,
}: {
  value: Decoration
  change?: (v: Decoration) => void
  selected?: number | null
  select?: (i: number) => void
  defaultArt?: boolean
}) {
  const drag = useRef<{index: number; dx: number; dy: number} | null>(null)
  const {t: l} = useLingui()
  function move(i: number, x: number, y: number) {
    const bound = (v: number) => Math.max(0, Math.min(100, Math.round(v)))
    change?.({
      ...value,
      stickers: value.stickers.map((s, n) =>
        n === i ? {...s, x: bound(x), y: bound(y)} : s,
      ),
    })
  }
  return (
    <div className="ce-layer" aria-hidden={!change || undefined}>
      {value.stickers.map((s, i) => {
        const style = {left: s.x + '%', top: s.y + '%'}
        const image = <StickerImage id={s.id} defaultArt={defaultArt} />
        if (!change)
          return (
            <span className="ce-stamp" style={style} key={i}>
              {image}
            </span>
          )
        return (
          <button
            type="button"
            key={i}
            style={style}
            className="ce-stamp"
            aria-label={l`Move ${labels[s.id]} sticker`}
            aria-pressed={i === selected}
            onFocus={() => select?.(i)}
            onPointerDown={e => {
              if (e.button !== 0) return
              const el = e.currentTarget,
                r = el.getBoundingClientRect()
              drag.current = {
                index: i,
                dx: e.clientX - r.left - r.width / 2,
                dy: e.clientY - r.top - r.height / 2,
              }
              select?.(i)
              el.setPointerCapture(e.pointerId)
            }}
            onPointerMove={e => {
              const d = drag.current
              if (!d || d.index !== i) return
              const r = e.currentTarget.parentElement!.getBoundingClientRect()
              move(
                i,
                ((e.clientX - d.dx - r.left) * 100) / r.width,
                ((e.clientY - d.dy - r.top) * 100) / r.height,
              )
            }}
            onPointerUp={() => {
              drag.current = null
            }}
            onPointerCancel={() => {
              drag.current = null
            }}
            onKeyDown={e => {
              const delta: Record<string, [number, number]> = {
                ArrowLeft: [-2, 0],
                ArrowRight: [2, 0],
                ArrowUp: [0, -2],
                ArrowDown: [0, 2],
              }
              if (delta[e.key]) {
                e.preventDefault()
                move(i, s.x + delta[e.key][0], s.y + delta[e.key][1])
              }
            }}>
            {image}
          </button>
        )
      })}
    </div>
  )
}
const gradients = {
  aurora: {
    base: '#123645',
    image:
      'radial-gradient(ellipse at top right, #14765d, transparent 65%), linear-gradient(120deg, #171936, #124339)',
  },
  sunset: {
    base: '#f9a784',
    image: 'linear-gradient(115deg, #ffe3a3, #ffac92 55%, #ed9ac0)',
  },
  chrome: {
    base: '#b3c5df',
    image:
      'linear-gradient(173deg, #e9f4ff, #a1b8d6 43%, #819ab7 49%, #e5f5ff 51%, #a8b9d3)',
  },
}
const firstGradient = {from: '#261945', to: '#16635b', angle: 120}
function backgroundStyle(value: Decoration) {
  const g = value.gradient
  if (value.gradientPreset) {
    const preset = gradients[value.gradientPreset]
    return {backgroundColor: preset.base, backgroundImage: preset.image}
  }
  if (!g) return {backgroundColor: colorFor(value.background)}
  return {
    backgroundColor: g.from,
    backgroundImage: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
  }
}
function surface(value: Decoration): CSSProperties {
  const background = backgroundStyle(value)
  const color = background.backgroundColor
  return {
    ...background,
    border: value.borderColor ? `2px solid ${value.borderColor}` : undefined,
    '--ce-ink':
      value.textColor ??
      (color ? (darkInk(color) ? '#10151b' : '#fff') : undefined),
    '--ce-font': value.font ? fonts[value.font] : undefined,
  } as CSSProperties & Record<`--ce-${string}`, string | undefined>
}
function patterned(d: Decoration) {
  return (
    !d.gradientPreset &&
    !d.gradient &&
    !!d.background &&
    Object.hasOwn(presetColors, d.background)
  )
}
function rowTheme(alf: Alf, design?: Decoration): Alf {
  const background = design && backgroundStyle(design).backgroundColor
  if (!background) return alf
  const themeName = darkInk(background) ? 'light' : 'dark'
  return {...alf, themeName, theme: alf.themes[themeName]}
}

export function PostSkin({
  record,
  moderation,
  children,
}: PropsWithChildren<{
  record: unknown
  moderation: ModerationDecision | undefined
}>) {
  const [plain, setPlain] = useState(false),
    alf = useContext(AlfContext),
    {t: l} = useLingui()
  const design = readDecoration(record)
  const value =
    design &&
    moderation &&
    !moderation.ui('contentList').blur &&
    !moderation.ui('contentView').blur
      ? design
      : undefined
  const enclosing = useContext(DecorationContext)
  if (!value)
    return enclosing ? (
      <DecorationContext.Provider value={undefined}>
        {children}
      </DecorationContext.Provider>
    ) : (
      children
    )
  return (
    <div
      className="ce-feed-skin"
      data-pattern={!plain && patterned(value)}
      style={plain ? undefined : surface(value)}>
      <AlfContext.Provider value={rowTheme(alf, plain ? undefined : value)}>
        <DecorationContext.Provider value={plain ? undefined : value}>
          {children}
        </DecorationContext.Provider>
      </AlfContext.Provider>
      {!plain && <StickerLayer value={value} />}
      <button
        className="ce-reader-toggle"
        type="button"
        aria-pressed={plain}
        onClick={event => {
          event.preventDefault()
          event.stopPropagation()
          setPlain(!plain)
        }}>
        {plain ? l`Show decorations` : l`Show plain post`}
      </button>
    </div>
  )
}
export const DecorationContext = createContext<Decoration | undefined>(
  undefined,
)
export function useDecoration() {
  return useContext(DecorationContext)
}
export function DraftCanvas({
  post,
  active,
  handle,
  name,
  avatar,
  change,
  children,
}: PropsWithChildren<{
  post: PostDraft
  active: boolean
  handle?: string
  name?: string
  avatar?: string
  change: (v: Decoration) => void
}>) {
  const w = useContext(Work)!,
    {t: l} = useLingui()
  const designing = active && w.open && w.mode !== 'write'
  const plain = w.mode === 'plain',
    value = post.decoration ?? empty
  const alf = useContext(AlfContext)
  const design = designing && !plain ? value : undefined
  const iconProps = {
    width: 18,
    fill: design?.iconColor ?? rowTheme(alf, design).theme.palette.contrast_500,
  }
  const {text, ranges} = value.tags
    ? parseTags(post.richtext.text)
    : {text: post.richtext.text, ranges: []}
  const canvas = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  function addSticker(
    id: StickerId,
    drop?: {clientX: number; clientY: number},
  ) {
    const row = canvas.current
      ?.querySelector(':scope > .ce-layer')
      ?.getBoundingClientRect()
    if (
      !row?.width ||
      !row.height ||
      !body.current ||
      value.stickers.length >= 12
    )
      return
    const range = document.createRange()
    range.selectNodeContents(body.current)
    const position = drop
      ? rowPosition(row, drop.clientX, drop.clientY)
      : placeNearText(row, range.getBoundingClientRect(), value.stickers)
    change({...value, stickers: [...value.stickers, {id, ...position}]})
    w.select(value.stickers.length)
  }
  useImperativeHandle(active ? w.placement : null, () => ({add: addSticker}))
  return (
    <div
      ref={canvas}
      className="ce-draft"
      data-design={designing}
      onDragOver={e => {
        if (
          design &&
          value.stickers.length < 12 &&
          e.dataTransfer.types.includes(stickerDragType)
        ) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }
      }}
      onDropCapture={e => {
        if (!design || !e.dataTransfer.types.includes(stickerDragType)) return
        e.preventDefault()
        e.stopPropagation()
        const payload = e.dataTransfer.getData(stickerDragType)
        const id = stickerIds.find(
          candidate => payload === post.id + '/' + candidate,
        )
        if (id) addSticker(id, e)
      }}
      data-pattern={designing && !plain && patterned(value)}
      style={designing && !plain ? surface(value) : undefined}>
      {designing && (
        <div className="ce-preview">
          {avatar ? (
            <img className="ce-avatar" src={avatar} alt="" />
          ) : (
            <span className="ce-avatar" />
          )}
          <div>
            <strong>{name || handle}</strong> <small>@{handle}</small>
          </div>
          <div ref={body} className="ce-body">
            {(plain ? text : effectText(text, 0, ranges)) || l`What's up?`}
          </div>
        </div>
      )}
      {children}
      {designing && (
        <div className="ce-actions" aria-hidden="true">
          <Reply {...iconProps} />
          <Repost {...iconProps} />
          <Heart {...iconProps} />
          <span>
            <Bookmark {...iconProps} />
            <Chain {...iconProps} />
            <Share {...iconProps} />
            <More {...iconProps} />
          </span>
        </div>
      )}
      {designing && !plain && (
        <StickerLayer
          value={value}
          change={change}
          selected={w.selected}
          defaultArt={w.defaultArt}
          select={w.select}
        />
      )}
    </div>
  )
}
export function Tools({
  post,
  dispatch,
  wrap,
}: {
  post: PostDraft
  dispatch: (a: PostAction) => void
  wrap: (tag: Effect) => void
}) {
  const w = useContext(Work)!,
    {t: l} = useLingui()
  const [colorField, setColorField] = useState<
    'textColor' | 'iconColor' | 'borderColor'
  >('textColor')
  const [query, setQuery] = useState('')
  const {data: pack} = useStickerPack()
  if (!w.open) return null
  const v = post.decoration ?? empty
  function update(value: Decoration) {
    dispatch({
      type: 'decorate',
      value: hasDecoration(value) ? value : undefined,
    })
  }
  function styleChange(change: Partial<Decoration>) {
    update({...v, ...change})
    w.setMode('design')
  }
  const customGradient = v.gradient ?? firstGradient
  const tabs = {stickers: l`Stickers`, style: l`Style`, tags: l`Text effects`}
  const effectNames = {
    wave: l`Wave`,
    blink: l`Blink`,
    rainbow: l`Rainbow`,
    marquee: l`Marquee`,
    wiggle: l`Wiggle`,
    sparkle: l`Sparkle`,
  }
  const colors = [
    ['textColor', l`Text color`, '#ffffff'],
    ['iconColor', l`Icon color`, '#9db4c7'],
    ['borderColor', l`Border color`, '#7098a2'],
  ] as const
  const [, currentLabel, fallback] = colors.find(([key]) => key === colorField)!
  const currentColor = v[colorField]
  const modes = {write: l`Write`, design: l`Ceesky`, plain: l`Other clients`}
  const terms = query.toLowerCase().trim().split(/\s+/)
  const matches = stickerIds.filter(id => {
    const words = [
      id,
      labels[id].toLowerCase(),
      keywords[id] ?? '',
      animatedStickers.has(id) ? 'animated gif' : '',
    ].join(' ')
    return terms.every(term => words.includes(term))
  })
  const tray = (
    <section aria-label={l`Post decorations`} className="ce-tray">
      <div className="ce-strip">
        <div>
          {(Object.keys(tabs) as Tab[]).map(k => (
            <button
              type="button"
              key={k}
              aria-pressed={w.tab === k}
              onClick={() => {
                w.setTab(k)
                w.setMode(k === 'tags' ? 'write' : 'design')
              }}>
              {tabs[k]}
            </button>
          ))}
        </div>
        <div className="ce-modes">
          {(Object.keys(modes) as Mode[]).map(k => (
            <button
              type="button"
              key={k}
              aria-pressed={w.mode === k}
              onClick={() => w.setMode(k)}>
              {modes[k]}
            </button>
          ))}
        </div>
      </div>
      {pack && w.mode === 'design' && (
        <label className="ce-default-art">
          <input
            type="checkbox"
            checked={w.defaultArt}
            onChange={e => w.setDefaultArt(e.currentTarget.checked)}
          />
          {l`Preview default stickers`}
        </label>
      )}
      {w.tab === 'stickers' && (
        <>
          <div className="ce-sticker-search">
            <input
              type="search"
              aria-label={l`Search stickers`}
              placeholder={l`Search stickers`}
              value={query}
              onChange={e => setQuery(e.currentTarget.value)}
            />
            {w.selected !== null && v.stickers[w.selected] && (
              <button
                type="button"
                onClick={() => {
                  update({
                    ...v,
                    stickers: v.stickers.filter((_, i) => i !== w.selected),
                  })
                  w.select(null)
                }}>{l`Remove selected`}</button>
            )}
          </div>
          <div className="ce-sheet">
            {matches.length === 0 && (
              <span role="status">{l`No matching stickers`}</span>
            )}
            {matches.map(id => (
              <button
                type="button"
                key={id}
                disabled={v.stickers.length >= 12}
                aria-label={l`Add ${labels[id]}`}
                draggable={v.stickers.length < 12}
                onDragStart={e => {
                  if (w.mode !== 'design') w.setMode('design')
                  e.dataTransfer.effectAllowed = 'copy'
                  e.dataTransfer.setData(stickerDragType, post.id + '/' + id)
                  const image = e.currentTarget.querySelector('img')
                  if (image?.complete)
                    e.dataTransfer.setDragImage(
                      image,
                      image.width / 2,
                      image.height / 2,
                    )
                }}
                onClick={() => {
                  if (w.mode !== 'design') flushSync(() => w.setMode('design'))
                  w.placement.current?.add(id)
                }}>
                <StickerImage id={id} />
                {labels[id]}
              </button>
            ))}
          </div>
        </>
      )}
      {w.tab === 'style' && (
        <div className="ce-styles">
          <div className="ce-options" aria-label={l`Background`}>
            {(
              [
                ['', l`Default`],
                ['nebula', l`Nebula`],
                ['mint', l`Mint`],
                ['apricot', l`Apricot`],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={
                  !v.gradientPreset &&
                  !v.gradient &&
                  (v.background ?? '') === key
                }
                onClick={() => {
                  update({
                    ...v,
                    gradientPreset: undefined,
                    gradient: undefined,
                    background: key || undefined,
                  })
                  w.setMode('design')
                }}>
                <i style={{background: key ? presetColors[key] : undefined}} />
                {label}
              </button>
            ))}
            <div className="ce-custom">
              <button
                type="button"
                aria-pressed={
                  !v.gradientPreset &&
                  !v.gradient &&
                  (v.background?.startsWith('#') ?? false)
                }
                onClick={() => {
                  update({
                    ...v,
                    gradientPreset: undefined,
                    gradient: undefined,
                    background: colorFor(v.background) ?? '#32264f',
                  })
                  w.setMode('design')
                }}>{l`Solid color`}</button>
              <input
                type="color"
                aria-label={l`Solid background color`}
                value={colorFor(v.background) ?? '#32264f'}
                onChange={e => {
                  update({
                    ...v,
                    gradientPreset: undefined,
                    gradient: undefined,
                    background: e.currentTarget.value,
                  })
                  w.setMode('design')
                }}
              />
            </div>
          </div>
          <div className="ce-options" role="group" aria-label={l`Gradients`}>
            {(
              [
                ['aurora', l`Aurora`],
                ['sunset', l`Sunset`],
                ['chrome', l`Chrome`],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={v.gradientPreset === key}
                onClick={() =>
                  styleChange({
                    background: undefined,
                    gradient: undefined,
                    gradientPreset: key,
                  })
                }>
                <i style={{backgroundImage: gradients[key].image}} />
                {label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={typeof v.gradient === 'object'}
              onClick={() =>
                styleChange({
                  background: undefined,
                  gradientPreset: undefined,
                  gradient: customGradient,
                })
              }>{l`Custom gradient`}</button>
          </div>
          {typeof v.gradient === 'object' && (
            <div className="ce-options">
              {(
                [
                  ['from', l`Start color`],
                  ['to', l`End color`],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="color"
                    value={customGradient[key]}
                    onChange={e =>
                      styleChange({
                        gradient: {
                          ...customGradient,
                          [key]: e.currentTarget.value,
                        },
                      })
                    }
                  />
                </label>
              ))}
              <label>
                {l`Angle`}{' '}
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={customGradient.angle}
                  onChange={e =>
                    styleChange({
                      gradient: {
                        ...customGradient,
                        angle: e.currentTarget.valueAsNumber,
                      },
                    })
                  }
                />{' '}
                {customGradient.angle}°
              </label>
            </div>
          )}
          <div className="ce-colors">
            <div
              className="ce-color-fields"
              role="group"
              aria-label={l`Post colors`}>
              {colors.map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-label={label}
                  aria-pressed={colorField === key}
                  onClick={() => setColorField(key)}>
                  <i aria-hidden="true" style={{backgroundColor: v[key]}} />
                  <span>
                    {label}
                    <small>{v[key]?.toUpperCase() ?? l`Auto`}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="ce-palette" role="group" aria-label={currentLabel}>
              {(
                [
                  ['#fff5db', l`Cream`],
                  ['#ff9cac', l`Rose`],
                  ['#e7bdff', l`Lilac`],
                  ['#80dcff', l`Sky`],
                  ['#8be6bc', l`Seafoam`],
                  ['#243147', l`Midnight`],
                ] as const
              ).map(([hex, name]) => (
                <button
                  type="button"
                  key={hex}
                  className="ce-swatch"
                  aria-label={name}
                  title={name}
                  aria-pressed={currentColor?.toLowerCase() === hex}
                  onClick={() => styleChange({[colorField]: hex})}>
                  <i
                    style={{
                      backgroundColor: hex,
                      color: darkInk(hex) ? '#182028' : '#fff',
                    }}>
                    {currentColor?.toLowerCase() === hex ? '✓' : ''}
                  </i>
                </button>
              ))}
              <label className="ce-pick-color">
                {l`Custom…`}
                <input
                  aria-label={l`Custom ${currentLabel}`}
                  type="color"
                  value={currentColor ?? fallback}
                  onChange={e =>
                    styleChange({[colorField]: e.currentTarget.value})
                  }
                />
              </label>
              <button
                type="button"
                disabled={!currentColor}
                onClick={() =>
                  styleChange({[colorField]: undefined})
                }>{l`Reset`}</button>
            </div>
          </div>
          <label>
            {l`Typeface`}{' '}
            <select
              value={v.font ?? ''}
              onChange={e => {
                update({
                  ...v,
                  font:
                    (e.currentTarget.value as Decoration['font']) || undefined,
                })
                w.setMode('design')
              }}>
              <option value="">{l`System`}</option>
              <option value="storybook">{l`Storybook`}</option>
              <option value="terminal">{l`Terminal`}</option>
            </select>
          </label>
        </div>
      )}
      {w.tab === 'tags' && (
        <div className="ce-tagtools">
          <p>{l`Select words and choose an effect, or choose one and type between its tags. Choose Ceesky to preview.`}</p>
          {effects.map(k => (
            <button
              key={k}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                update({...v, tags: true})
                w.setMode('write')
                requestAnimationFrame(() => wrap(k))
              }}>
              <span className={'ce-' + k}>
                {k === 'marquee' ? (
                  <span>{effectNames[k]}</span>
                ) : (
                  effectNames[k]
                )}
              </span>
            </button>
          ))}
          {!v.tags && parseTags(post.richtext.text).ranges.length > 0 && (
            <button
              type="button"
              onClick={() => {
                update({...v, tags: true})
                w.setMode('design')
              }}>{l`Apply typed tags`}</button>
          )}
        </div>
      )}
    </section>
  )
  return w.sidePane ? createPortal(tray, w.sidePane) : tray
}
