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
import {resolvePdsServiceUrl} from '#/state/queries/resolve-identity'
import {useResolveDidQuery} from '#/state/queries/resolve-uri'
import {atoms as a} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonText} from '#/components/Button'
import * as TextField from '#/components/forms/TextField'
import {HighlightedCode} from '#/components/HighlightedCode'
import * as Layout from '#/components/Layout'
import {Loader} from '#/components/Loader'
import {RichText} from '#/components/RichText'
import {Text} from '#/components/Typography'
import {UPLOAD_COLLECTION} from '../constants'
import {INCORRECT_PASSPHRASE} from '../crypto/age'
import {clearPassphraseFromHash, readPassphraseFromHash} from '../fragment'
import {decodePaste, languageForName} from '../paste'
import {parseUploadRecord} from '../records'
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
  const {name, rkey} = route.params
  const {data: did} = useResolveDidQuery(name)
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
        const pdsUrl = await resolvePdsServiceUrl(did)
        if (!pdsUrl) throw new Error(l`The author's server could not be found.`)
        const recordUrl = new URL('/xrpc/com.atproto.repo.getRecord', pdsUrl)
        recordUrl.searchParams.set('repo', did)
        recordUrl.searchParams.set('collection', UPLOAD_COLLECTION)
        recordUrl.searchParams.set('rkey', rkey)
        const recordResponse = await fetch(recordUrl.toString())
        if (!recordResponse.ok) {
          throw new Error(l`This file could not be found.`)
        }
        const record = (await recordResponse.json()) as {
          uri: string
          value: unknown
        }
        const item = parseUploadRecord(record.uri, record.value, {
          private: false,
        })
        if (!item) throw new Error(l`This link is not a Drive file.`)

        const blobUrl = new URL('/xrpc/com.atproto.sync.getBlob', pdsUrl)
        blobUrl.searchParams.set('did', did)
        blobUrl.searchParams.set('cid', item.cid)
        const blobResponse = await fetch(blobUrl.toString())
        if (!blobResponse.ok) {
          throw new Error(l`The file could not be downloaded.`)
        }
        const bytes = new Uint8Array(await blobResponse.arrayBuffer())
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
  }, [did, l, passphrase, rkey])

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
          <DriveContent
            item={state.item}
            text={state.text}
            bytes={state.bytes}
          />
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
