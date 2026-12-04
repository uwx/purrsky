import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {formatBytes, formatDriveDate} from '../format'
import {type DriveItem, isPasteMimeType} from '../types'

/**
 * Who wrote the item, when, and what it is. The author's handle is resolved by
 * the caller; the DID stands in until it is known, so a shared link still names
 * its owner.
 *
 * Kept apart from the screen so it can be rendered without the app shell.
 */
export function DriveItemMeta({
  item,
  authorDid,
  authorName,
}: {
  item: DriveItem
  authorDid: string | undefined
  authorName?: string
}) {
  const {t: l, i18n} = useLingui()
  const t = useTheme()
  const author = authorName ? `@${authorName}` : authorDid
  const written = formatDriveDate(i18n, item.createdAt)

  return (
    <View
      style={[
        a.flex_row,
        a.flex_wrap,
        a.align_center,
        a.gap_xs,
        a.px_lg,
        a.pt_md,
      ]}>
      {author ? (
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {/* The name is a child so translators can place it in the sentence. */}
          <Trans>by {author}</Trans>
        </Text>
      ) : null}
      {author && written ? (
        <Text style={[a.text_sm, t.atoms.text_contrast_low]}>·</Text>
      ) : null}
      {written ? (
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{written}</Text>
      ) : null}
      <Text style={[a.text_sm, t.atoms.text_contrast_low]}>·</Text>
      <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
        {isPasteMimeType(item.mimeType)
          ? item.encrypted
            ? l`Encrypted paste`
            : l`Paste`
          : `${item.mimeType} · ${formatBytes(item.size)}`}
      </Text>
      {item.private ? (
        <>
          <Text style={[a.text_sm, t.atoms.text_contrast_low]}>·</Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            <Trans>Private</Trans>
          </Text>
        </>
      ) : null}
    </View>
  )
}
