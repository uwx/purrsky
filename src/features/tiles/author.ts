import {useDeerVerificationEnabled} from '#/state/preferences/deer-verification'
import {STALE} from '#/state/queries'
import {useDeerVerificationLookup} from '#/state/queries/deer-verification'
import {useProfileQuery} from '#/state/queries/profile'
import {type app} from '#/lexicons'
import {tileUriDid} from './detect'
import {isVerifiedTileAuthor} from './permissions'
import {type TileRef} from './record'

/**
 * The account a tile belongs to: the DID its at-URI names the repo by.
 * Undefined for a URI that names it by handle: such a tile has no author as
 * far as the app is concerned (see `tileUriDid`). Every pointer the app acts
 * on is by DID: the ones in posts (`record.ts`), in install records
 * (`installs.ts`), and the ones `fetchTileRecord` hands back.
 */
export function tileAuthorDid(tile: TileRef | string): string | undefined {
  return tileUriDid(typeof tile === 'string' ? tile : tile.uri)
}

export type TileAuthor = {
  profile: app.bsky.actor.defs.ProfileViewDetailed
  /**
   * Verified, or a trusted verifier, by the viewer's verification settings.
   * Undefined while that is still being looked up, so the card never claims
   * more than it knows either way.
   */
  trusted: boolean | undefined
}

/**
 * The tile's author for the card footer, with whether they are verified.
 * Undefined until the profile has loaded. Only autoplay acts on `trusted`: a
 * tile by anyone plays when it is clicked.
 */
export function useTileAuthor(tile: TileRef | string): TileAuthor | undefined {
  const did = tileAuthorDid(tile)
  const {data: profile} = useProfileQuery({
    did,
    staleTime: STALE.MINUTES.FIVE,
  })
  const deerEnabled = useDeerVerificationEnabled()
  const {state, isPending} = useDeerVerificationLookup({
    profile,
    enabled: deerEnabled,
  })
  if (!profile) return undefined
  const trusted = isVerifiedTileAuthor(
    deerEnabled ? state : profile.verification,
  )
  return {profile, trusted: trusted || !isPending ? trusted : undefined}
}
