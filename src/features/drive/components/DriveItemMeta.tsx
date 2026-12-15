import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {PostMeta} from '#/view/com/util/PostMeta'
import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {type app} from '#/lexicons'
import {describeItem, formatDriveDate} from '../format'
import {makeDriveLink} from '../links'
import {type DriveItem} from '../types'

/**
 * The item's author and time, in the same control a post uses: display name,
 * handle and timestamp, with the author linking to their profile and the time
 * to the item itself. Doing it with `PostMeta` rather than a bespoke row is what
 * makes it look and behave the same - hover cards, gradient names, and the
 * relative time all come along.
 *
 * The file's own facts (kind, size, privacy) sit on a second line, because a
 * post has no equivalent for them.
 */
export function DriveItemMeta({
  item,
  author,
}: {
  item: DriveItem
  author: app.bsky.actor.defs.ProfileViewDetailed | undefined
}) {
  const {t: l, i18n} = useLingui()
  const t = useTheme()
  const details = describeItem(item, l)

  return (
    <View style={[a.px_lg, a.pt_md, a.gap_2xs]}>
      {author ? (
        /*
         * A record has no post to link to, so the timestamp points at the item
         * itself: the same page, which is where a shared link lands.
         */
        <PostMeta
          author={author}
          moderation={undefined}
          timestamp={item.createdAt}
          postUri={item.uri}
          postHref={makeDriveLink(
            {did: author.did, handle: author.handle},
            item.rkey,
          )}
        />
      ) : (
        // Until the profile resolves there is nothing to link, but the time is
        // still known and worth showing.
        <Text style={[a.text_md, t.atoms.text_contrast_medium]}>
          {formatDriveDate(i18n, item.createdAt)}
        </Text>
      )}
      <View style={[a.flex_row, a.flex_wrap, a.align_center, a.gap_xs]}>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {details}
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
    </View>
  )
}
