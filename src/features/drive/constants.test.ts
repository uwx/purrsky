import {z} from 'zod'

import {OPTIONAL_OAUTH_SCOPES} from '#/state/session/oauth-config'
import driveLexicon from '../../../lexicons/racing/puppykitty/drive.json'
import {DRIVE_SPACE_COLLECTIONS, DRIVE_SPACE_TYPE, UPLOAD_COLLECTION} from './constants'

/**
 * `oauth-config.ts` is loaded by plain Node, which does not resolve the `#/`
 * alias, so it cannot import these constants and repeats the space type and
 * collections as literals. These tests keep the two copies in step, and keep
 * them in step with the space type's lexicon, which is what an authorization
 * server reads to materialize a bare grant's collections.
 */
const spaceTypeLexicon = z.object({
  id: z.literal(DRIVE_SPACE_TYPE),
  defs: z.object({
    main: z.object({
      type: z.literal('space'),
      key: z.literal('literal:self'),
      collections: z.array(z.string()),
    }),
  }),
})

describe('drive constants', () => {
  it('match the space type lexicon', () => {
    // Bundlers inline JSON imports; the lexicon is the source of truth.
    const lexicon = spaceTypeLexicon.parse(driveLexicon)
    expect(lexicon.defs.main.collections).toEqual([...DRIVE_SPACE_COLLECTIONS])
  })

  it('declare a literal self key, which the space ref relies on', () => {
    expect(driveLexicon.defs.main.key).toBe('literal:self')
  })

  it('name the upload collection in the declared set', () => {
    expect(DRIVE_SPACE_COLLECTIONS).toContain(UPLOAD_COLLECTION)
  })

  it('agree with the request in oauth-config', () => {
    // The copies in oauth-config are not exported, so they are asserted
    // through the grant string, which is what a session actually gets.
    expect(OPTIONAL_OAUTH_SCOPES.drive).toBe(
      `space:${DRIVE_SPACE_TYPE}?manage=create`,
    )
  })
})
