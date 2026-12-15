import {type DidString} from '@atproto/syntax'

export type AppViewPresetId = 'bluesky' | 'eurosky' | 'blacksky'

export const APP_VIEW_PRESETS: readonly {
  id: AppViewPresetId
  url: string
  did: string
}[] = [
  {
    id: 'bluesky',
    url: 'https://api.bsky.app',
    did: 'did:web:api.bsky.app',
  },
  {
    id: 'eurosky',
    url: 'https://api.eurosky.network',
    did: 'did:web:api.eurosky.network',
  },
  {
    id: 'blacksky',
    url: 'https://api.blacksky.community',
    did: 'did:web:api.blacksky.community',
  },
]

/**
 * Witchsky has no appview override store: the configured proxy DID is the
 * appview DID.
 */
export function getAppViewDid(defaultDid: string): DidString {
  return defaultDid as DidString
}
