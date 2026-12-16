import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {Pressable, View} from 'react-native'
import EmojiPicker from '@emoji-mart/react'
import {useLingui} from '@lingui/react/macro'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'

import {chroma} from '#/platform/chroma-formats'
import {useA11y} from '#/state/a11y'
import {textInputWebEmitter} from '#/view/com/composer/text-input/textInputWebEmitter'
import {atoms as a, flattenToCSS, useTheme} from '#/alf'
import * as Menu from '../Menu'
import {Text} from '../Typography'
import {useWebPreloadEmoji} from './preload'
import {
  type Emoji,
  type PickerProps,
  type RootProps,
  type TriggerProps,
} from './types'

export * from './types'

/**
 * emoji-mart's picker derives its colors from `--rgb-*` (triplets used with
 * `rgb(var(...))`) and `--color-border*` custom properties, read inside its
 * shadow root. Pass app-theme values so the picker matches the surrounding UI.
 */
function toRgbTriplet(color: string): string {
  return chroma(color).rgb().map(Math.round).join(', ')
}

const CUSTOM_PANEL_COLUMNS = 10

/**
 * emoji-mart's fixed-width formula: `perLine * 36px` emoji cells plus its 12px
 * padding and 16px scrollbar gutter. Passing the matching `perLine` makes the
 * picker fill this width exactly.
 */
const CUSTOM_PANEL_WIDTH = CUSTOM_PANEL_COLUMNS * 36 + 12 + 16

const EmojiPickerContext = createContext<{
  onEmojiSelect: (emoji: Emoji) => void
  nextFocusRef: RootProps['nextFocusRef']
} | null>(null)

/**
 * Provides emoji picker context and wraps children in a {@link Menu.Root}.
 *
 * On emoji select, fires a `textInputWebEmitter` event (for web text inputs
 * that listen for emoji insertions) and forwards to the optional
 * `onEmojiSelect` callback.
 *
 * @platform web
 */
export function Root({
  children,
  control,
  onEmojiSelect,
  preloadOnMount = true,
  nextFocusRef,
}: RootProps) {
  useWebPreloadEmoji({immediate: preloadOnMount})

  const value = useMemo(
    () => ({
      onEmojiSelect: (emoji: Emoji) => {
        textInputWebEmitter.emit('emoji-inserted', emoji)

        if (onEmojiSelect) onEmojiSelect(emoji)
      },
      nextFocusRef,
    }),
    [onEmojiSelect, nextFocusRef],
  )

  return (
    <EmojiPickerContext value={value}>
      <Menu.Root control={control}>{children}</Menu.Root>
    </EmojiPickerContext>
  )
}

/**
 * Passthrough to {@link Menu.Trigger}. Accepts the same render-prop children
 * pattern.
 *
 * @platform web
 */
export function Trigger(props: TriggerProps) {
  return <Menu.Trigger {...props} />
}

/**
 * Renders the emoji picker inside a Radix `DropdownMenu.Portal`.
 *
 * Holding Shift while selecting an emoji keeps the picker open for
 * multi-select. Otherwise the menu closes after each selection.
 *
 * Must be rendered inside a {@link Root}.
 *
 * @platform web
 */
export function Picker({keepOpenWhenShiftHeld = true, customTab}: PickerProps) {
  const {onEmojiSelect, nextFocusRef} = useEmojiPickerContext()
  const {control} = Menu.useMenuContext()
  const {reduceMotionEnabled} = useA11y()
  const {t: l} = useLingui()
  const t = useTheme()
  const isShiftDown = useRef(false)
  const [tab, setTab] = useState<'unicode' | 'custom'>('unicode')
  const hasCustom = Boolean(customTab)
  const cssVars = {
    '--rgb-color': toRgbTriplet(t.atoms.text.color),
    '--rgb-accent': toRgbTriplet(t.palette.primary_500),
    '--rgb-background': toRgbTriplet(t.atoms.bg.backgroundColor),
    '--rgb-input': toRgbTriplet(t.atoms.bg_contrast_25.backgroundColor),
    '--color-border': t.atoms.border_contrast_low.borderColor,
    '--color-border-over': t.atoms.border_contrast_medium.borderColor,
  } as React.CSSProperties

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        isShiftDown.current = true
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        isShiftDown.current = false
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)

    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [])

  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        sideOffset={5}
        collisionPadding={{left: 5, right: 5, bottom: 5}}
        className="dropdown-menu-transform-origin dropdown-menu-constrain-size"
        onCloseAutoFocus={evt => {
          if (!nextFocusRef) return
          let element =
            nextFocusRef instanceof Function
              ? nextFocusRef()
              : nextFocusRef.current
          if (element) {
            evt.preventDefault()
            element.focus()
          }
        }}>
        <div
          onWheel={evt => evt.stopPropagation()}
          style={{
            ...flattenToCSS([
              !reduceMotionEnabled && a.zoom_fade_in,
              // emoji-mart paints its own surface from --rgb-background; the
              // tab row and custom panel sit on the same surface.
              hasCustom && t.atoms.bg,
              hasCustom && {width: CUSTOM_PANEL_WIDTH},
            ]),
            ...cssVars,
          }}>
          {hasCustom && customTab ? (
            <View
              style={[
                a.flex_row,
                a.gap_xs,
                a.px_sm,
                a.pt_sm,
                a.border_b,
                t.atoms.border_contrast_low,
              ]}>
              <TabButton
                active={tab === 'unicode'}
                label={l`Unicode emoji`}
                onPress={() => setTab('unicode')}
              />
              <TabButton
                active={tab === 'custom'}
                label={customTab.label}
                onPress={() => setTab('custom')}
              />
            </View>
          ) : null}
          {!hasCustom || tab === 'unicode' ? (
            <EmojiPicker
              autoFocus={!hasCustom || tab === 'unicode'}
              theme={t.scheme === 'dark' ? 'dark' : 'light'}
              perLine={hasCustom ? CUSTOM_PANEL_COLUMNS : 9}
              onEmojiSelect={(emoji: Emoji) => {
                onEmojiSelect(emoji)

                if (!keepOpenWhenShiftHeld || !isShiftDown.current) {
                  control.close()
                }
              }}
            />
          ) : null}
          {hasCustom && customTab && tab === 'custom' ? (
            <View
              style={[
                a.p_sm,
                {width: '100%', maxHeight: 435, overflow: 'scroll'},
              ]}>
              {customTab.renderPanel(() => control.close())}
            </View>
          ) : null}
        </div>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  )
}

function TabButton({
  active,
  label,
  onPress,
  children,
}: {
  active: boolean
  label: string
  onPress: () => void
  children?: React.ReactNode
}) {
  const t = useTheme()
  return (
    <Pressable
      role="tab"
      aria-selected={active}
      accessibilityLabel={label}
      accessibilityHint=""
      onPress={onPress}
      style={[
        a.flex_row,
        a.align_center,
        a.gap_xs,
        a.px_sm,
        a.py_xs,
        a.rounded_xs,
        {borderBottomWidth: 2},
        active
          ? [t.atoms.bg_contrast_25, {borderBottomColor: t.palette.primary_500}]
          : [{borderBottomColor: 'transparent'}],
      ]}>
      {children ?? (
        <Text
          style={[
            a.text_sm,
            active ? a.font_semi_bold : a.font_medium,
            t.atoms.text,
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

function useEmojiPickerContext() {
  const ctx = useContext(EmojiPickerContext)
  if (!ctx)
    throw new Error(
      'EmojiPicker.Picker must be used within an EmojiPicker.Root component',
    )
  return ctx
}
