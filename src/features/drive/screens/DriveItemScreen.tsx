import {useEffect, useState} from 'react'
import {Image, ScrollView, View} from 'react-native'
import {isDid} from '@atproto/api'
import {Trans, useLingui} from '@lingui/react/macro'
import markdownit from 'markdown-it'

import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
} from '#/lib/routes/types'
import {htmlToSegments, segmentsToText} from '#/lib/strings/bridged-html'
import {useProfileQuery} from '#/state/queries/profile'
import {useResolveDidQuery} from '#/state/queries/resolve-uri'
import {usePdsClient} from '#/state/session'
import {atoms as a} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonText} from '#/components/Button'
import * as TextField from '#/components/forms/TextField'
import {HighlightedCode} from '#/components/HighlightedCode'
import * as Layout from '#/components/Layout'
import {Loader} from '#/components/Loader'
import {RichText} from '#/components/RichText'
import {Text} from '#/components/Typography'
import {DriveItemMeta} from '../components/DriveItemMeta'
import {INCORRECT_PASSPHRASE} from '../crypto/age'
import {clearPassphraseFromHash, readPassphraseFromHash} from '../fragment'
import {loadDriveItem} from '../load'
import {decodePaste, languageForName} from '../paste'
import {downloadBytes} from '../transfer'
import {type DriveItem, isPasteMimeType} from '../types'

const markdown = markdownit({html: false, linkify: true, breaks: true})

type Loaded =
  | {state: 'loading'}
  | {state: 'locked'}
  | {state: 'error'; message: string}
  | {state: 'ready'; item: DriveItem; text?: string; bytes: Uint8Array}

/**
 * One Drive item. A public item is an ordinary repo record whose blob anyone
 * can fetch from the author's PDS; a private one lives in the author's own
 * space, so only their own session can open it and the link is theirs to share.
 */
export function DriveItemScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'DriveItem'>) {
  const {t: l} = useLingui()
  const {name, rkey, private: privateParam} = route.params
  /*
   * `private` arrives as a real boolean from an in-app push, but as the string
   * "1" from a URL, since the route parser reads the query string.
   */
  const isPrivate = privateParam === true || privateParam === '1'
  const pdsClient = usePdsClient()
  const {data: did} = useResolveDidQuery(name)
  const {data: authorProfile} = useProfileQuery({did})
  const authorName = authorProfile?.handle ?? undefined
  const [passphrase, setPassphrase] = useState<string>()
  const [passphraseInput, setPassphraseInput] = useState('')
  const [state, setState] = useState<Loaded>({state: 'loading'})

  // A shared link carries the passphrase in its fragment; read it once.
  useEffect(() => {
    void readPassphraseFromHash().then(value => {
      if (value) setPassphrase(value)
    })
  }, [])

  useEffect(() => {
    if (!did) return
    let active = true
    void (async () => {
      try {
        if (!isDid(did)) throw new Error(l`This link names no account.`)
        /*
         * `private` comes from the route: a link to a private item is the
         * author's own, and its record lives in their space repo, not their
         * public one.
         */
        const {item, bytes} = await loadDriveItem({
          client: pdsClient,
          did,
          rkey,
          private: isPrivate,
        })
        if (!active) return

        if (!isPasteMimeType(item.mimeType)) {
          setState({state: 'ready', item, bytes})
          return
        }
        if (item.encrypted && !passphrase) {
          setState({state: 'locked'})
          return
        }
        const text = await decodePaste({
          bytes,
          encrypted: item.encrypted,
          passphrase,
        })
        if (!active) return
        if (passphrase) clearPassphraseFromHash()
        setState({state: 'ready', item, text, bytes})
      } catch (error) {
        if (!active) return
        if (error instanceof Error && error.message === INCORRECT_PASSPHRASE) {
          setState({state: 'locked'})
          return
        }
        setState({
          state: 'error',
          message: error instanceof Error ? error.message : String(error),
        })
      }
    })()
    return () => {
      active = false
    }
  }, [did, isPrivate, l, passphrase, pdsClient, rkey])

  return (
    <Layout.Screen testID="driveItemScreen">
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            {state.state === 'ready' ? state.item.name : l`File`}
          </Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        {state.state === 'loading' ? (
          <View style={[a.p_2xl, a.align_center]}>
            <Loader size="lg" />
          </View>
        ) : state.state === 'error' ? (
          <View style={[a.p_lg]}>
            <Admonition type="error">{state.message}</Admonition>
          </View>
        ) : state.state === 'locked' ? (
          <View style={[a.p_lg, a.gap_md]}>
            <Text style={[a.text_md, a.leading_snug]}>
              <Trans>
                This paste is encrypted. Enter its passphrase, or open the link
                that has the passphrase in it.
              </Trans>
            </Text>
            <TextField.Root>
              <TextField.Input
                label={l`Passphrase`}
                value={passphraseInput}
                onChangeText={setPassphraseInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </TextField.Root>
            <Button
              label={l`Decrypt`}
              size="large"
              color="primary"
              onPress={() => setPassphrase(passphraseInput)}>
              <ButtonText>
                <Trans>Decrypt</Trans>
              </ButtonText>
            </Button>
          </View>
        ) : (
          <>
            <DriveItemMeta
              item={state.item}
              authorDid={did}
              authorName={authorName}
            />
            <DriveContent
              item={state.item}
              text={state.text}
              bytes={state.bytes}
            />
          </>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}

function DriveContent({
  item,
  text,
  bytes,
}: {
  item: DriveItem
  text?: string
  bytes: Uint8Array
}) {
  const {t: l} = useLingui()
  const language = languageForName(item.name)

  if (text === undefined) {
    return (
      <View style={[a.p_lg, a.gap_md]}>
        {item.mimeType.startsWith('image/') ? (
          <ImagePreview bytes={bytes} mimeType={item.mimeType} />
        ) : null}
        <Button
          label={l`Download`}
          size="large"
          color="primary"
          onPress={() => void downloadBytes(item.name, bytes, item.mimeType)}>
          <ButtonText>
            <Trans>Download</Trans>
          </ButtonText>
        </Button>
      </View>
    )
  }

  if (language === 'markdown') {
    const segments = htmlToSegments(markdown.render(text))
    return (
      <ScrollView contentContainerStyle={[a.p_lg]}>
        <RichText value={segmentsToText(segments)} htmlSegments={segments} />
      </ScrollView>
    )
  }

  return (
    <ScrollView contentContainerStyle={[a.p_lg]}>
      <HighlightedCode code={text} language={language} selectable />
    </ScrollView>
  )
}

function ImagePreview({
  bytes,
  mimeType,
}: {
  bytes: Uint8Array
  mimeType: string
}) {
  const [uri, setUri] = useState<string>()
  useEffect(() => {
    const blob = new Blob([new Uint8Array(bytes)], {type: mimeType})
    const url = URL.createObjectURL(blob)
    setUri(url)
    return () => URL.revokeObjectURL(url)
  }, [bytes, mimeType])
  if (!uri) return <Loader size="lg" />
  return (
    <Image
      source={{uri}}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
      style={{width: '100%', height: 320}}
    />
  )
}
