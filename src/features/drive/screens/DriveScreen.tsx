import {useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {useHaptics} from '#/lib/haptics'
import {type NavigationProp} from '#/lib/routes/types'
import {type CommonNavigatorParams, type NativeStackScreenProps} from '#/lib/routes/types'
import {useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {OAuthPermissionGate} from '#/components/dialogs/OAuthPermissionGate'
import * as SegmentedControl from '#/components/forms/SegmentedControl'
import {ArrowUpFromLine_Stroke2_Corner0_Rounded as UploadIcon} from '#/components/icons/Arrow'
import {Lock_Stroke2_Corner0_Rounded as LockIcon} from '#/components/icons/Lock'
import {PageText_Stroke2_Corner0_Rounded as PageIcon} from '#/components/icons/Page'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import * as Menu from '#/components/Menu'
import {Text} from '#/components/Typography'
import {useDriveAvailability} from '../availability'
import {AGE_MIME_TYPE, ZLIB_MIME_TYPE} from '../constants'
import {formatBytes, formatDriveDate} from '../format'
import {makeDriveLink} from '../links'
import {
  type DriveKind,
  useDeleteDriveItemMutation,
  useDriveItemsQuery,
} from '../queries'
import {type DriveItem} from '../types'
import {useDriveActions} from '../useDriveActions'

/**
 * The Drive: the account's files and pastes, in two tabs. Public items are
 * ordinary records in the account's repo and open to anyone with the link;
 * private ones live in the account's atproto Space, which only the account can
 * read. See `space.ts` for what happens on a PDS without Spaces.
 */
export function DriveScreen(
  _props: NativeStackScreenProps<CommonNavigatorParams, 'Drive'>,
) {
  const {t: l} = useLingui()
  const [kind, setKind] = useState<DriveKind>('public')
  const availability = useDriveAvailability()
  const h = useHaptics()
  const {uploadFileAction, newPasteAction} = useDriveActions(kind)
  /*
   * Only `no-spaces` disables the tab: the PDS has no Spaces, so no grant
   * would help. A missing grant does not disable it - selecting Private then
   * opens the consent dialog below, which is the only way to fix it.
   */
  const privateDisabled = availability.state === 'no-spaces'

  return (
    <Layout.Screen testID="driveScreen">
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        {/*
          * `align="left"` and no `Slot`: the slot is a fixed 34px box sized for
          * one round button, so two buttons there overflow the center column.
          * This is the SavedFeeds pattern for a wider header action.
        */}
        <Layout.Header.Content align="left">
          <Layout.Header.TitleText>
            <Trans context="screen title: the user's files and pastes">
              Drive
            </Trans>
          </Layout.Header.TitleText>
        </Layout.Header.Content>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Button
            label={l`Upload file`}
            size="small"
            color="secondary"
            shape="round"
            onPress={uploadFileAction}>
            <ButtonIcon icon={UploadIcon} />
          </Button>
          <Button
            label={l`New paste`}
            size="small"
            color="primary"
            onPress={newPasteAction}>
            <ButtonText>
              <Trans>New paste</Trans>
            </ButtonText>
          </Button>
        </View>
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.px_lg, a.pt_md, a.pb_sm]}>
          <SegmentedControl.Root
            label={l`Storage`}
            type="radio"
            value={kind}
            onChange={value => {
              if (value === 'private' && privateDisabled) return
              h.selection()
              setKind(value)
            }}>
            <SegmentedControl.Item value="public" label={l`Public`}>
              <SegmentedControl.ItemText>
                <Trans context="Drive tab: records anyone can open">
                  Public
                </Trans>
              </SegmentedControl.ItemText>
            </SegmentedControl.Item>
            <SegmentedControl.Item
              value="private"
              label={l`Private`}
              disabled={privateDisabled}>
              <SegmentedControl.ItemText>
                <Trans context="Drive tab: records only the owner can open">
                  Private
                </Trans>
              </SegmentedControl.ItemText>
            </SegmentedControl.Item>
          </SegmentedControl.Root>
        </View>

        {availability.state === 'no-spaces' ? (
          <View style={[a.px_lg, a.pb_md]}>
            <Admonition type="info">
              <Trans>
                Private storage needs a PDS that supports atproto Spaces. Public
                uploads still work.
              </Trans>
            </Admonition>
          </View>
        ) : null}

        {/*
          * The gate renders its children once the grant covers the Drive, and
          * otherwise prompts for it. The list only needs it for the private tab;
          * public records need no space access at all.
          *
          * `style` gives the prompt the page gutter: it is laid out for a
          * dialog body, which would otherwise supply that padding. It applies
          * only to the prompt, so the list rows keep their own.
        */}
        {kind === 'private' ? (
          <OAuthPermissionGate
            permission="drive"
            style={[a.px_lg, a.py_md]}>
            <DriveList kind={kind} />
          </OAuthPermissionGate>
        ) : (
          <DriveList kind={kind} />
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}

function DriveList({kind}: {kind: DriveKind}) {
  const {t: l} = useLingui()
  const t = useTheme()
  const {data, isLoading, isError, refetch} = useDriveItemsQuery({kind})

  if (isLoading) {
    return (
      <View style={[a.p_2xl, a.align_center]}>
        <Loader size="lg" />
      </View>
    )
  }

  if (isError || !data) {
    return (
      <View style={[a.p_2xl, a.align_center, a.gap_md]}>
        <Text style={[a.text_md, a.text_center]}>
          <Trans>Your files could not be loaded.</Trans>
        </Text>
        <Button
          label={l`Try again`}
          size="small"
          color="secondary"
          onPress={() => void refetch()}>
          <ButtonText>
            <Trans>Try again</Trans>
          </ButtonText>
        </Button>
      </View>
    )
  }

  if (data.length === 0) {
    return (
      <View style={[a.px_2xl, a.py_5xl, a.align_center, a.gap_md]}>
        <PageIcon size="3xl" style={t.atoms.text_contrast_low} />
        <Text style={[a.text_lg, a.font_semi_bold, a.text_center]}>
          <Trans>Nothing here yet</Trans>
        </Text>
        <Text
          style={[
            a.text_md,
            a.leading_snug,
            a.text_center,
            t.atoms.text_contrast_medium,
            {maxWidth: 360},
          ]}>
          {kind === 'private'
            ? l`Files you keep private live in your own space and only you can open them.`
            : l`Upload a file or write a paste, then share its link in a post.`}
        </Text>
      </View>
    )
  }

  return (
    <View>
      {data.map(item => (
        <DriveRow key={item.uri} item={item} />
      ))}
    </View>
  )
}

function DriveRow({item}: {item: DriveItem}) {
  const {t: l, i18n} = useLingui()
  const t = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const {currentAccount} = useSession()
  const ax = useDriveActions(item.private ? 'private' : 'public')
  const open = () => {
    navigation.push('DriveItem', {
      name: currentAccount?.did ?? '',
      rkey: item.rkey,
      private: item.private,
    })
  }
  const deleteMutation = useDeleteDriveItemMutation()
  const deleteControl = Dialog.useDialogControl()
  const isPaste = item.mimeType === ZLIB_MIME_TYPE || item.mimeType === AGE_MIME_TYPE

  return (
    <View>
      <View style={[a.flex_row, a.align_center, a.gap_md, a.px_lg, a.py_sm]}>
        {/*
          * The name and details are the press target: a row that only shares
          * and deletes gives no way to read a paste or download a file.
        */}
        <Link
          label={l`Open ${item.name}`}
          /*
           * A path, not a screen, so the web gets a real href and native
           * deep-links the same route. `private` rides in the query because it
           * tells the viewer which of the author's repos to read, and the route
           * path alone cannot say that.
           */
          to={`${makeDriveLink(
            {did: currentAccount?.did ?? '', handle: currentAccount?.handle},
            item.rkey,
          )}${item.private ? '?private=1' : ''}`}
          style={[a.flex_row, a.align_center, a.gap_md, a.flex_1]}>
          <PageIcon size="md" style={t.atoms.text_contrast_medium} />
          <View style={[a.flex_1, a.gap_2xs]}>
            <Text style={[a.text_md, a.font_medium]} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={[a.flex_row, a.align_center, a.gap_xs]}>
              {item.encrypted ? (
                <LockIcon size="xs" style={t.atoms.text_contrast_low} />
              ) : null}
              <Text
                style={[a.text_xs, t.atoms.text_contrast_medium]}
                numberOfLines={1}>
                {isPaste ? l`Paste` : formatBytes(item.size)}
                {formatDriveDate(i18n, item.createdAt)
                  ? ` · ${formatDriveDate(i18n, item.createdAt)}`
                  : ''}
              </Text>
            </View>
          </View>
        </Link>
        <Menu.Root>
          <Menu.Trigger label={l`More actions for ${item.name}`}>
            {({props}) => (
              <Button
                {...props}
                label={l`More actions for ${item.name}`}
                size="small"
                color="secondary"
                shape="round">
                <ButtonText>···</ButtonText>
              </Button>
            )}
          </Menu.Trigger>
          <Menu.Outer>
            <Menu.Item label={l`Open`} onPress={open}>
              <Menu.ItemText>
                <Trans>Open</Trans>
              </Menu.ItemText>
            </Menu.Item>
            <Menu.Item
              label={l`Share`}
              onPress={() => void ax.shareItem(item)}>
              <Menu.ItemText>
                <Trans>Share</Trans>
              </Menu.ItemText>
            </Menu.Item>
            <Menu.Item
              label={l`Delete`}
              onPress={() => deleteControl.open()}>
              <Menu.ItemText>
                <Trans>Delete</Trans>
              </Menu.ItemText>
            </Menu.Item>
          </Menu.Outer>
        </Menu.Root>
      </View>
      <Dialog.Outer control={deleteControl}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={l`Delete ${item.name}`}>
          <View style={[a.gap_lg]}>
            <Text style={[a.text_lg, a.font_semi_bold]}>
              <Trans>Delete this file?</Trans>
            </Text>
            <Text>
              <Trans>
                The record is removed from your repository and the link stops
                working. This cannot be undone.
              </Trans>
            </Text>
            <Button
              label={l`Delete`}
              color="negative"
              size="large"
              disabled={deleteMutation.isPending}
              onPress={() => {
                // The mutation runs after the close animation, per Dialog's contract.
                deleteControl.close(() => {
                  deleteMutation.mutate({item})
                })
              }}>
              <ButtonText>
                <Trans>Delete</Trans>
              </ButtonText>
            </Button>
          </View>
          <Dialog.Close />
        </Dialog.ScrollableInner>
      </Dialog.Outer>
    </View>
  )
}
