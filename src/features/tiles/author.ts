import {useDeerVerificationEnabled} from '#/state/preferences/deer-verification'
import {STALE} from '#/state/queries'
import {useDeerVerificationLookup} from '#/state/queries/deer-verification'
import {useProfileQuery} from '#/state/queries/profile'
<<<<<<< HEAD
||||||| parent of 2b90bc3445 (deploy (#366))
import {useMuVerificationQuery} from '#/state/queries/verification/useMuVerificationQuery'
import {resolveDidAndPds} from '#/state/session/resolve-pds'
=======
import {useMuVerificationQuery} from '#/state/queries/verification/useMuVerificationQuery'
>>>>>>> 2b90bc3445 (deploy (#366))
import {type app} from '#/lexicons'
<<<<<<< HEAD
import {tileUriDid} from './detect'
import {isVerifiedTileAuthor} from './permissions'
||||||| parent of 2b90bc3445 (deploy (#366))
import {parseTileUri} from './detect'
import {fetchIsTrustedTileAuthor, isTrustedTileAuthor} from './permissions'
=======
import {tileUriDid} from './detect'
import {fetchIsTrustedTileAuthor, isTrustedTileAuthor} from './permissions'
>>>>>>> 2b90bc3445 (deploy (#366))
import {type TileRef} from './record'

/**
<<<<<<< HEAD
 * The account a tile belongs to: the DID its at-URI names the repo by.
 * Undefined for a URI that names it by handle: such a tile has no author as
 * far as the app is concerned (see `tileUriDid`). Every pointer the app acts
 * on is by DID: the ones in posts (`record.ts`), in install records
 * (`installs.ts`), and the ones `fetchTileRecord` hands back.
||||||| parent of 2b90bc3445 (deploy (#366))
 * The account a tile belongs to: the repo in its at-URI. A DID when the
 * pointer was written by mu (the record is read back from the author's PDS by
 * DID), but a handle is possible in a post from another client.
=======
 * The account a tile belongs to: the DID its at-URI names the repo by.
 * Undefined for a URI that names it by handle: such a tile has no author as
 * far as mu is concerned, so it is never trusted (see `tileUriDid`). Every
 * pointer mu acts on is by DID: the ones in posts (`record.ts`), in install
 * records (`installs.ts`), and the ones `fetchTileRecord` hands back.
>>>>>>> 2b90bc3445 (deploy (#366))
 */
<<<<<<< HEAD
export function tileAuthorDid(tile: TileRef | string): string | undefined {
  return tileUriDid(typeof tile === 'string' ? tile : tile.uri)
||||||| parent of 2b90bc3445 (deploy (#366))
export function tileAuthorActor(tile: TileRef | string): string | undefined {
  return parseTileUri(typeof tile === 'string' ? tile : tile.uri)?.repo
}

/**
 * Whether a tile may run, resolved outside a render: the gate the embeds
 * apply before loading anything, and the post pipeline before attaching. A
 * handle is resolved to its DID first; anything that fails to resolve is not
 * trusted.
 */
export async function fetchIsTrustedTile(
  queryClient: QueryClient,
  appviewClient: Client,
  tile: TileRef | string,
): Promise<boolean> {
  const actor = tileAuthorActor(tile)
  if (!actor) return false
  try {
    const did = actor.startsWith('did:')
      ? actor
      : (await resolveDidAndPds(actor)).did
    return await fetchIsTrustedTileAuthor(queryClient, appviewClient, did)
  } catch {
    return false
  }
=======
export function tileAuthorDid(tile: TileRef | string): string | undefined {
  return tileUriDid(typeof tile === 'string' ? tile : tile.uri)
}

/**
 * Whether a tile may run, resolved outside a render: the gate the embeds
 * apply before loading anything, and the post pipeline before attaching.
 * Nothing is resolved here: the verdict is on the DID in the pointer, the
 * same DID the tile is then loaded by, so there is no second lookup that
 * could be told something else. A pointer by handle is not trusted.
 *
 * `fresh` asks for the author's verification anew rather than taking an
 * answer up to five minutes old: what a play does, so that an author whose
 * verification was withdrawn stops playing at once.
 */
export async function fetchIsTrustedTile(
  queryClient: QueryClient,
  appviewClient: Client,
  tile: TileRef | string,
  {fresh = false}: {fresh?: boolean} = {},
): Promise<boolean> {
  const did = tileAuthorDid(tile)
  if (!did) return false
  return fetchIsTrustedTileAuthor(queryClient, appviewClient, did, {fresh})
>>>>>>> 2b90bc3445 (deploy (#366))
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
