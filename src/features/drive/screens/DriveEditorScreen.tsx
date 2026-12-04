import {useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
  type NavigationProp,
} from '#/lib/routes/types'
import {atoms as a, useTheme} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonText} from '#/components/Button'
import * as TextField from '#/components/forms/TextField'
import {HighlightedCode} from '#/components/HighlightedCode'
import * as Layout from '#/components/Layout'
import * as Menu from '#/components/Menu'
import {Text} from '#/components/Typography'
import {IS_ANDROID} from '#/env'
import {useDriveAvailability} from '../availability'
import {PASTE_LANGUAGES, type PasteLanguage} from '../constants'
import {INCORRECT_PASSPHRASE} from '../crypto/age'
import {clearPassphraseFromHash} from '../fragment'
import {useDriveActions} from '../useDriveActions'

/** The default name a new paste is recorded under, and its link's suffix. */
const DEFAULT_PASTE_NAME = 'paste.md'

/**
 * The paste editor: text, a language, and whether to encrypt. Markdown and
 * code are the same editor; the language only decides how the viewer renders
 * it.
 */
export function DriveEditorScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'DriveEditor'>) {
  const {t: l} = useLingui()
  const t = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const availability = useDriveAvailability()
  const [text, setText] = useState('')
  const [language, setLanguage] = useState<PasteLanguage>(
    route.params?.language === 'markdown' ? 'markdown' : 'text',
  )
  /*
   * The tab the editor was opened from decides where the paste is stored.
   * Encryption is a separate choice: a private paste need not be encrypted,
   * and an encrypted one is not thereby private.
   */
  const isPrivate =
    route.params?.private === true || route.params?.private === '1'
  const [encrypted, setEncrypted] = useState(false)
  const [name, setName] = useState(DEFAULT_PASTE_NAME)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const actions = useDriveActions(isPrivate ? 'private' : 'public')
  const privateDisabled = isPrivate && availability.state === 'no-spaces'

  const save = async () => {
    if (!text.trim() || pending) return
    setPending(true)
    setError('')
    try {
      const result = await actions.createPasteAction({
        text,
        name,
        encrypted,
      })
      if (!result) throw new Error(l`Not signed in`)
      const [repo] = result.item.uri.slice('at://'.length).split('/')
      navigation.replace('DriveItem', {
        name: repo,
        rkey: result.item.rkey,
        private: result.item.private,
      })
      if (result.passphrase) {
        // The passphrase is in the link that is copied next.
        clearPassphraseFromHash()
        await actions.shareItem(result.item, result.passphrase)
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message === INCORRECT_PASSPHRASE
          ? l`The paste could not be encrypted.`
          : err instanceof Error
            ? err.message
            : String(err),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Layout.Screen testID="driveEditorScreen">
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        {/*
          * `align="left"` and no `Slot`: the slot is a fixed 34px box sized for
          * one round icon button, so a text button there overflows the center
          * column. This is the SavedFeeds pattern for a wider header action.
        */}
        <Layout.Header.Content align="left">
          <Layout.Header.TitleText>
            <Trans context="screen title: writing a new paste">New paste</Trans>
          </Layout.Header.TitleText>
        </Layout.Header.Content>
        <Button
          label={l`Save`}
          size="small"
          color="primary"
          /*
           * A private paste cannot be saved on a PDS without Spaces, and it
           * must not silently fall back to a public one: the tab said private.
           */
          disabled={pending || !text.trim() || privateDisabled}
          onPress={() => void save()}>
          <ButtonText>
            <Trans>Save</Trans>
          </ButtonText>
        </Button>
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.p_lg, a.gap_md]}>
          <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
            {isPrivate
              ? l`Saved to your private Drive space. Only you can open it.`
              : encrypted
                ? l`Saved publicly, encrypted with a passphrase.`
                : l`Saved publicly. Anyone with the link can open it.`}
          </Text>

          <TextField.Root>
            <TextField.Input
              label={l`Name`}
              value={name}
              onChangeText={setName}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </TextField.Root>

          <View style={[a.flex_row, a.gap_sm, a.align_center]}>
            <Menu.Root>
              <Menu.Trigger label={l`Language`}>
                {({props}) => (
                  <Button
                    {...props}
                    label={l`Language`}
                    size="small"
                    color="secondary">
                    <ButtonText>{language}</ButtonText>
                  </Button>
                )}
              </Menu.Trigger>
              <Menu.Outer>
                <Menu.Group>
                  {PASTE_LANGUAGES.map(value => (
                    <Menu.Item
                      key={value}
                      label={value}
                      onPress={() => {
                        setLanguage(value)
                        setName(
                          value === 'markdown' ? 'paste.md' : `paste.${value}`,
                        )
                      }}>
                      <Menu.ItemText>{value}</Menu.ItemText>
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Outer>
            </Menu.Root>
            <Button
              label={l`Encrypt this paste`}
              size="small"
              color={encrypted ? 'primary' : 'secondary'}
              onPress={() => setEncrypted(value => !value)}>
              <ButtonText>
                {encrypted ? l`Encrypted` : l`Encrypt`}
              </ButtonText>
            </Button>
          </View>

          {privateDisabled ? (
            <Admonition type="info">
              <Trans>
                Private storage needs a PDS that supports atproto Spaces, which
                this account's server does not. Open New paste from the Public
                tab to save one.
              </Trans>
            </Admonition>
          ) : null}

          {error ? <Admonition type="error">{error}</Admonition> : null}

          <TextField.Root>
            <TextField.Input
              label={l`Paste`}
              value={text}
              onChangeText={setText}
              multiline
              numberOfLines={12}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                {minHeight: 240, fontFamily: IS_ANDROID ? 'monospace' : 'Courier New'},
              ]}
            />
          </TextField.Root>

          {text ? (
            <View style={[a.pt_sm]}>
              <HighlightedCode
                code={text}
                language={language === 'markdown' ? 'markdown' : language}
                selectable
              />
            </View>
          ) : null}
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
