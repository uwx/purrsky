import {useRef, useState} from 'react'
import {
  type LayoutChangeEvent,
  type StyleProp,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'
import {useLingui} from '@lingui/react/macro'

import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {useGlobalDialogsControlContext} from '#/components/dialogs/Context'
import {type app} from '#/lexicons'
import {useTileAuthor} from '../../author'
import {measureTileInset, type TileInset} from '../../inset'
import {useTilePlay} from '../../play'
import {type TileRef} from '../../record'
import {tileHeight, tileLimits, type TileSizing} from '../../sizing'
import {useTileWarning} from '../../warning'
import {TileCard} from '../TileCard'
import {TilePlayer} from '../TilePlayer'

/**
 * A tile post's embed on iOS and Android: the link card until it is tapped,
 * then the tile, running in a WebView on the hosted page where the
 * screenshot was. See `index.web.tsx` for the web, which runs the loader in
 * the page itself.
 *
 * The first tap on a device asks whether to play at all (`warning.tsx`). The
 * card shows whether the tile's author is verified, but any tile plays on a
 * tap; only autoplay is for verified authors.
 *
 * A running tile spreads to the edges of its post (`fullWidth`), as on the
 * web: where the card sits inside the post is measured when the tile starts
 * (`../../inset.ts`) and cancelled out, so the tile runs flush from edge to
 * edge and its height follows the manifest's sizing at that width. Where the
 * author's avatar is beside the card, the tile first moves down to clear it.
 *
 * While a tile runs, the card is no longer a way into the post: touches on
 * it stay in it.
 *
 * A running tile spreads to the edges of its post (`fullWidth`), as on the
 * web: where the card sits inside the post is measured when the tile starts
 * (`../../inset.ts`) and cancelled out, so the tile runs flush from edge to
 * edge and its height follows the manifest's sizing at that width. Where the
 * author's avatar is beside the card, the tile first moves down to clear it.
 *
 * While a tile runs, the card is no longer a way into the post: touches on
 * it stay in it.
 *
 * As it runs, a tile can ask for another height over the size protocol
 * (https://dasl.ing/tp-size.html), which the hosted page passes up; it gets
 * what it asks for within mu's limits, as on the web: the width is the
 * column's, and the height stops where the post's chrome above and below the
 * tile would leave the screen.
 */
export function TileEmbed({
  link,
  tile,
  onOpen,
  style,
  preview = false,
  fullWidth = false,
  autoplay = false,
}: {
  link: app.bsky.embed.external.ViewExternal
  tile: TileRef
  onOpen?: () => void
  style?: StyleProp<ViewStyle>
  /** Composer preview: not interactive. */
  preview?: boolean
  /** Whether a running tile may spread to the edges of the post it is in. */
  fullWidth?: boolean
  /** Load the tile on mount instead of waiting for a tap. */
  autoplay?: boolean
}) {
  const {t: l} = useLingui()
  const {linkWarningDialogControl} = useGlobalDialogsControlContext()
  const author = useTileAuthor(tile)
<<<<<<< HEAD
  const {acknowledged, confirm, prompt} = useTileWarning()
||||||| parent of 2b90bc3445 (deploy (#366))
  const policy = useTilesPolicy()
  const [checking, setChecking] = useState(autoplay && !preview)
  const [active, setActive] = useState(false)
  const busyRef = useRef(false)
=======
>>>>>>> 2b90bc3445 (deploy (#366))
  const [width, setWidth] = useState(0)
  const [sizing, setSizing] = useState<TileSizing | undefined>()
  // The height the running tile last asked for, over the size protocol.
  const [asked, setAsked] = useState<number | undefined>()
<<<<<<< HEAD
  const [inset, setInset] = useState<TileInset | undefined>()
  const rootRef = useRef<React.ComponentRef<typeof View>>(null)
  /*
   * The checks, the card and the tile's coming and going are `useTilePlay`'s.
   * There is nothing to load here: mounting the player is what loads the
   * tile, and it reports its own failures (`fail`).
   */
  const {status, paused, activate, stop, fail} = useTilePlay<true>({
    tile,
    preview,
    // Only a verified author's tile plays by itself, and only on a device that
    // has been told what a tile is; any other waits for a tap.
    autoplay: autoplay && acknowledged && author?.trusted === true,
    onOpen,
    load: () => Promise.resolve(true as const),
    // Measured while the card is still where it was laid out.
    onStart: () => {
      setInset(fullWidth ? measureTileInset(rootRef.current) : undefined)
    },
    onStop: () => {
      setSizing(undefined)
      setAsked(undefined)
      setInset(undefined)
    },
  })
  const active = status === 'active'
  const title = link.title || l`Mini`
||||||| parent of 2b90bc3445 (deploy (#366))
  const title = link.title || l`Tile`
=======
  const [inset, setInset] = useState<TileInset | undefined>()
  const rootRef = useRef<React.ComponentRef<typeof View>>(null)
  /*
   * The checks, the card and the tile's coming and going are `useTilePlay`'s.
   * There is nothing to load here: mounting the player is what loads the
   * tile, and it reports its own failures (`fail`).
   */
  const {status, paused, activate, stop, fail} = useTilePlay<true>({
    tile,
    preview,
    autoplay,
    onOpen,
    load: () => Promise.resolve(true as const),
    // Measured while the card is still where it was laid out.
    onStart: () => {
      setInset(fullWidth ? measureTileInset(rootRef.current) : undefined)
    },
    onStop: () => {
      setSizing(undefined)
      setAsked(undefined)
      setInset(undefined)
    },
  })
  const active = status === 'active'
  const title = link.title || l`Tile`
>>>>>>> 2b90bc3445 (deploy (#366))
  const {height: windowHeight} = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const limits = tileLimits(width, windowHeight - insets.top - insets.bottom)

  const onLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width)
  }

  if (active) {
    const spread = inset && {
      marginLeft: -inset.left,
      marginRight: -inset.right,
      marginTop: inset.top,
    }
    return (
      <View
        ref={rootRef}
        style={[spread ? spread : a.w_full]}
        onLayout={onLayout}
        /*
         * A running tile keeps the touches that land on it. The post it is
         * in is itself a link (and so is a quote's box), and without this a
         * tap in the tile would also open the post: the WebView takes its
         * touches natively, and React Native still reports them to the
         * views around it. The buttons in the card's footer are further in
         * and answer first.
         */
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}>
        <TileCard
          link={link}
          author={author}
          style={style}
          flush={!!spread}
          media={
            <TilePlayer
              uri={tile.uri}
              height={tileHeight(sizing, width, asked, limits)}
              limits={limits}
              onSizing={setSizing}
              onSize={want => {
                if (want.height) setAsked(want.height)
              }}
              onLink={(href, activated) => {
                /*
                 * A link out of the tile is ours to open, or not. The tile
                 * chose the address, so the user sees it first, in the
                 * dialog mu shows for any link it does not vouch for, and
                 * opens it from there. A request nobody tapped for is
                 * dropped.
                 */
                if (activated) {
                  linkWarningDialogControl.open({displayText: '', href})
                }
              }}
              onError={fail}
            />
          }
          action={
            <Button
<<<<<<< HEAD
              label={l`Close this mini`}
||||||| parent of 2b90bc3445 (deploy (#366))
              label={l`Stop this tile`}
=======
              label={l`Close this app`}
>>>>>>> 2b90bc3445 (deploy (#366))
              size="tiny"
              color="secondary"
<<<<<<< HEAD
              onPress={stop}>
              <ButtonText>{l`Close mini`}</ButtonText>
||||||| parent of 2b90bc3445 (deploy (#366))
              onPress={deactivate}>
              <ButtonText>{l`Stop`}</ButtonText>
=======
              onPress={stop}>
              <ButtonText>{l`Close App`}</ButtonText>
>>>>>>> 2b90bc3445 (deploy (#366))
            </Button>
          }
        />
      </View>
    )
  }

  return (
    <View ref={rootRef} style={[a.w_full]} onLayout={onLayout}>
      <Button
        label={l`Play ${title}`}
        onPress={() => confirm(() => void activate())}
        style={[a.rounded_md]}>
        {({hovered, pressed}) => (
          <TileCard
            link={link}
            author={author}
            hovered={hovered}
            pressed={pressed}
            loading={status === 'loading'}
            paused={paused}
            style={style}
          />
        )}
      </Button>
      {prompt}
    </View>
  )
}
