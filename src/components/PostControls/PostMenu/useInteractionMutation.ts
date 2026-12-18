import {TID} from '@atproto/common-web'
import {useMutation} from '@tanstack/react-query'

import {usePdsClient} from '#/state/session'
import {com} from '#/lexicons'

/** Wafrn's bite record, consumed by their firehose from any repo. */
export const BITE_COLLECTION = 'net.wafrn.feed.bite'
/** Wafrn's explode record; like a bite it targets a post or profile at-uri. */
export const EXPLODE_COLLECTION = 'net.wafrn.feed.explode'
/** Atpoke's poke record; the subject is a bare did. */
export const POKE_COLLECTION = 'xyz.atpoke.graph.poke'

type InteractionCollection =
  typeof BITE_COLLECTION | typeof EXPLODE_COLLECTION | typeof POKE_COLLECTION

function useInteractionMutation(
  collection: InteractionCollection,
  subject: string,
) {
  const pdsClient = usePdsClient()
  return useMutation({
    mutationFn: () =>
      pdsClient.call(com.atproto.repo.putRecord, {
        repo: pdsClient.assertDid,
        collection,
        rkey: TID.nextStr(),
        record: {
          $type: collection,
          subject,
          createdAt: new Date().toISOString(),
        },
        // Our PDS does not know these lexicons.
        validate: false,
      }),
  })
}

/**
 * Bites a post (`at://did/app.bsky.feed.post/rkey`) or a profile (`at://did`);
 * wafrn tells them apart by whether the subject contains a post uri.
 */
export function useBiteMutation(subject: string) {
  return useInteractionMutation(BITE_COLLECTION, subject)
}

/** Explodes a post or profile; the subject is the target's at-uri. */
export function useExplodeMutation(subject: string) {
  return useInteractionMutation(EXPLODE_COLLECTION, subject)
}

/** Pokes a profile; the subject is the profile's did. */
export function usePokeMutation(did: string) {
  return useInteractionMutation(POKE_COLLECTION, did)
}
