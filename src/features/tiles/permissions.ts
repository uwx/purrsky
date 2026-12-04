import {type Client} from '@atproto/lex'
import {type AtIdentifierString} from '@atproto/syntax'
import {type QueryClient} from '@tanstack/react-query'

import {STALE} from '#/state/queries'
import {fetchDeerVerificationState} from '#/state/queries/deer-verification'
import {RQKEY as profileQueryKey} from '#/state/queries/profile'
import {readLastActiveAccount} from '#/state/session/util'
import {app} from '#/lexicons'

/**
 * Whether a tile's author (the account whose repo holds the `ing.dasl.masl`
 * record) is verified, or is a trusted verifier, by the viewer's own
 * verification settings: the appview's verification and, when the viewer has
 * turned it on, deer verification with their chosen verifiers
 * (`#/state/queries/deer-verification`).
 *
 * Any tile plays when it is clicked. This is what lets one play by itself,
 * with no click, and what lets one into the lists of the Minis tab.
 */
export function isVerifiedTileAuthor(
  verification:
    | Pick<
        app.bsky.actor.defs.VerificationState,
        'verifiedStatus' | 'trustedVerifierStatus'
      >
    | undefined,
): boolean {
  return (
    verification?.verifiedStatus === 'valid' ||
    verification?.trustedVerifierStatus === 'valid'
  )
}

/**
 * Resolves the author's verification and answers `isVerifiedTileAuthor`, and
 * throws when the verification cannot be read. For the lists of the Minis
 * tab, which must tell "not verified" from "nobody could be asked": the
 * first drops a tile from a list, the second is a list to try again.
 *
 * The answer may be the cached one, up to five minutes old, unless `fresh`,
 * which asks again whatever is cached.
 */
export async function fetchTileAuthorVerdict(
  queryClient: QueryClient,
  appviewClient: Client,
  did: string,
  {fresh = false}: {fresh?: boolean} = {},
): Promise<boolean> {
  const profile = await queryClient.fetchQuery({
    queryKey: profileQueryKey(did),
    staleTime: fresh ? 0 : STALE.MINUTES.FIVE,
    queryFn: () =>
      appviewClient.call(app.bsky.actor.getProfile, {
        actor: did as AtIdentifierString,
      }),
  })
  const verification = await fetchDeerVerificationState(
    queryClient,
    profile,
    readLastActiveAccount()?.did,
  )
  return isVerifiedTileAuthor(verification)
}

<<<<<<< HEAD
/**
 * Whether the author of a tile is verified (`fetchTileAuthorVerdict`), for
 * the lists: an author whose verification cannot be read is not.
 */
||||||| parent of 2b90bc3445 (deploy (#366))
/** Resolves the author's verification (cached) and answers `isTrustedTileAuthor`. */
=======
/**
 * Resolves the author's verification and answers `isTrustedTileAuthor`. The
 * answer may be the cached one, up to five minutes old, unless `fresh`, which
 * asks again whatever is cached. Either way the list of who may verify is the
 * app's shared one, which is reread once an hour. An author whose
 * verification cannot be read is not trusted.
 */
>>>>>>> 2b90bc3445 (deploy (#366))
export async function fetchIsTrustedTileAuthor(
  queryClient: QueryClient,
  appviewClient: Client,
  did: string,
  {fresh = false}: {fresh?: boolean} = {},
): Promise<boolean> {
  try {
<<<<<<< HEAD
    return await fetchTileAuthorVerdict(queryClient, appviewClient, did, {
      fresh,
    })
||||||| parent of 2b90bc3445 (deploy (#366))
    const verification = await queryClient.fetchQuery(
      muVerificationQueryOptions(queryClient, appviewClient, did),
    )
    return isTrustedTileAuthor(did, verification)
=======
    const options = muVerificationQueryOptions(queryClient, appviewClient, did)
    const verification = await queryClient.fetchQuery(
      fresh ? {...options, staleTime: 0} : options,
    )
    return isTrustedTileAuthor(did, verification)
>>>>>>> 2b90bc3445 (deploy (#366))
  } catch {
    return false
  }
}
