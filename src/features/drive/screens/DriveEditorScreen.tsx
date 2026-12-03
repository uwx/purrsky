import {useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
  type NavigationProp,
} from '#/lib/routes/types'
import {atoms as a} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonText} from '#/components/Button'
import * as TextField from '#/components/forms/TextField'
import {HighlightedCode} from '#/components/HighlightedCode'
import * as Layout from '#/components/Layout'
import * as Menu from '#/components/Menu'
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
  const navigation = useNavigation<NavigationProp>()
  const availability = useDriveAvailability()
  const [text, setText] = useState('')
  const [language, setLanguage] = useState<PasteLanguage>(
    route.params?.language === 'markdown' ? 'markdown' : 'text',
  )
  const [encrypted, setEncrypted] = useState(false)
  const [name, setName] = useState(DEFAULT_PASTE_NAME)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const actions = useDriveActions('public')
  const privateActions = useDriveActions('private')
  const privateDisabled = availability.state !== 'spaces'

  const save = async () => {
    if (!text.trim() || pending) return
    setPending(true)
    setError('')
    try {
      const target = encrypted ? privateActions : actions
      const result = await target.createPasteAction({
        text,
        name,
        encrypted,
      })
      if (!result) throw new Error(l`Not signed in`)
      const [repo] = result.item.uri.slice('at://'.length).split('/')
      navigation.replace('DriveItem', {name: repo, rkey: result.item.rkey})
      if (result.passphrase) {
        // The passphrase is in the link that is copied next.
        clearPassphraseFromHash()
        await target.shareItem(result.item, result.passphrase)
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
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            <Trans context="screen title: writing a new paste">New paste</Trans>
          </Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot>
          <Button
            label={l`Save`}
            size="small"
            color="primary"
            disabled={pending || !text.trim()}
            onPress={() => void save()}>
            <ButtonText>
              <Trans>Save</Trans>
            </ButtonText>
          </Button>
        </Layout.Header.Slot>
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.p_lg, a.gap_md]}>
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
              disabled={privateDisabled}
              onPress={() => setEncrypted(value => !value)}>
              <ButtonText>
                {encrypted ? l`Encrypted` : l`Encrypt`}
              </ButtonText>
            </Button>
          </View>

          {privateDisabled ? (
            <Admonition type="info">
              <Trans>
                Encrypted pastes need a PDS that supports atproto Spaces, so
                they are off for this account. You can still save a public
                paste.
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
