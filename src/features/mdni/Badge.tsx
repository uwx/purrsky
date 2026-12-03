import {Trans, useLingui} from '@lingui/react/macro'

import {useShowMdniBadge} from '#/state/preferences/show-mdni-badge'
import {STALE} from '#/state/queries'
import {useProfileQuery} from '#/state/queries/profile'
import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {type AnyProfileView} from '#/types/bsky/profile'
import {shouldShowMdniBadge} from './checker'

/**
 * Feed rows and hover cards only carry a basic view without a bio, so the
 * classifier needs the full profile before it can answer.
 */
export function useHasMdniBadge(profile: AnyProfileView) {
  const showMdniBadge = useShowMdniBadge()
  const hasDescription = 'description' in profile
  const {data: fullProfile} = useProfileQuery({
    did: showMdniBadge && !hasDescription ? profile.did : undefined,
    staleTime: STALE.MINUTES.FIFTEEN,
  })
  const description = hasDescription
    ? profile.description
    : fullProfile?.description

  return showMdniBadge && shouldShowMdniBadge({...profile, description})
}

export function MdniBadge({fontSize}: {fontSize: number}) {
  const {t: l} = useLingui()
  const t = useTheme()
  return (
    <Text
      emoji
      accessibilityLabel={l`Minors do not interact`}
      accessibilityHint=""
      allowFontScaling={false}
      style={[a.leading_tight, t.atoms.text_contrast_medium, {fontSize}]}>
      <Trans comment="Badge on accounts that ask minors not to interact">
        🔞
      </Trans>
    </Text>
  )
}
