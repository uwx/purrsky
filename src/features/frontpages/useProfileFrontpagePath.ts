import {isInvalidHandle} from '#/lib/strings/handles'
import {getNewsroomPublisherByDid} from '#/features/frontpages/legacy/publishers'
import {useDutchOutletQuery} from '#/features/news/dutch/queries'
import {NEWS_V2_ENABLED} from '#/features/newsFeed/config'
<<<<<<< HEAD
import {frontpagePath} from './frontpages'
import {findPublicationPreview} from './preview'
||||||| parent of 2cb449a8b2 (editorial profiles)
import {findFrontpage, frontpagePath, useFrontpages} from './frontpages'
=======
import {findFrontpage, frontpagePath, useFrontpages} from './frontpages'
import {findPublicationPreview} from './preview'
>>>>>>> 2cb449a8b2 (editorial profiles)

<<<<<<< HEAD
/**
 * With the news hub, every account has a frontpage. An aggregator outlet's
 * is addressed by its slug, looked up by the account's DID alone rather than
 * in the whole list; any other account's by its handle (or DID, without a
 * valid one). The handle address stands in while the lookup runs, so the
 * shortcut never waits on the aggregator.
 */
function useAggregatorFrontpagePath(profile: {
  did: string
  handle: string
}): string | undefined {
  const preview = findPublicationPreview(profile.did)
  const {outlet} = useDutchOutletQuery({ref: preview ? undefined : profile.did})
  const frontpage = preview ??
    outlet ?? {
      slug: isInvalidHandle(profile.handle) ? profile.did : profile.handle,
    }
  return frontpagePath(frontpage)
||||||| parent of 2cb449a8b2 (editorial profiles)
/** With the news hub, a frontpage is one of the news aggregator's outlets. */
function useAggregatorFrontpagePath(did: string): string | undefined {
  const {frontpages} = useFrontpages()
  const frontpage = findFrontpage(frontpages, did)
  return frontpage ? frontpagePath(frontpage) : undefined
=======
/** With the news hub, a frontpage is one of the news aggregator's outlets. */
function useAggregatorFrontpagePath(did: string): string | undefined {
  const preview = findPublicationPreview(did)
  const {frontpages} = useFrontpages({enabled: !preview})
  const frontpage = preview ?? findFrontpage(frontpages, did)
  return frontpage ? frontpagePath(frontpage) : undefined
>>>>>>> 2cb449a8b2 (editorial profiles)
}

/** Without it, a frontpage is one of the publishers registered in the app. */
<<<<<<< HEAD
function useRegisteredFrontpagePath({did}: {did: string}): string | undefined {
  const preview = findPublicationPreview(did)
  return preview
    ? frontpagePath(preview)
    : getNewsroomPublisherByDid(did)
      ? `/frontpage/${did}`
      : undefined
||||||| parent of 2cb449a8b2 (editorial profiles)
function useRegisteredFrontpagePath(did: string): string | undefined {
  return getNewsroomPublisherByDid(did) ? `/frontpage/${did}` : undefined
=======
function useRegisteredFrontpagePath(did: string): string | undefined {
  const preview = findPublicationPreview(did)
  return preview
    ? frontpagePath(preview)
    : getNewsroomPublisherByDid(did)
      ? `/frontpage/${did}`
      : undefined
>>>>>>> 2cb449a8b2 (editorial profiles)
}

/**
 * The path of the frontpage an account runs, if it runs one: every account
 * with the news hub, registered publishers without it. Picked once per
 * build, so a build without the news hub never asks the aggregator.
 */
export const useProfileFrontpagePath = NEWS_V2_ENABLED
  ? useAggregatorFrontpagePath
  : useRegisteredFrontpagePath
