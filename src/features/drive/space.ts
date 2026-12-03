import {type Client} from '@atproto/lex'
import {lexicons as spaceLexicons, personalspace,SpaceClient} from '@atproto/lex-space'
import {type DidString, SpaceRef, type SpaceRefString} from '@atproto/syntax'

import * as drive from '#/lexicons/racing/puppykitty/drive.defs'
import {DRIVE_SPACE_TYPE} from './constants'

/**
 * Thrown where the account's PDS does not implement atproto Spaces. Every
 * fallback branches on this one error, so it is constructed in exactly one
 * place: {@link openDriveSpace}.
 */
export class SpacesUnavailableError extends Error {
  readonly reachable = false

  constructor(message = 'This PDS does not support atproto Spaces') {
    super(message)
    this.name = 'SpacesUnavailableError'
  }
}

/** The Drive's own space ref: `<did>`'s single `self` space of its type. */
export function driveSpaceRef(did: DidString): SpaceRefString {
  return new SpaceRef(did, DRIVE_SPACE_TYPE, 'self').toString()
}

/**
 * A short-lived cache of opened spaces, by DID. `SpaceClient` reuses space
 * credentials, and each instance obtains its own, so one instance per account
 * is kept rather than one per query.
 */
const openedSpaces = new Map<string, Promise<SpaceClient | null>>()

function isUnsupportedMethodError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  if ('error' in error && error.error === 'MethodNotImplemented') return true
  if ('status' in error && (error.status === 404 || error.status === 501)) {
    return true
  }
  if ('cause' in error) return isUnsupportedMethodError(error.cause)
  return false
}

/**
 * The account's Drive space, or null when it has none yet.
 *
 * Throws {@link SpacesUnavailableError} on a PDS without Spaces, and lets an
 * auth error through so the caller can request the grant.
 */
export async function openDriveSpace(
  client: Client,
): Promise<SpaceClient | null> {
  const did = client.assertDid
  const cached = openedSpaces.get(did)
  if (cached) return cached

  const pending = (async () => {
    let spaces
    try {
      /*
       * Filtered by the account's own DID as well as by type: an unfiltered
       * listing makes the PDS assert a wildcard `authority=*` grant, which the
       * Drive's own-scope grant does not cover. The filter is what keeps the
       * request inside the grant.
       */
      spaces = await client.call(spaceLexicons.com.atproto.space.listSpaces.main, {
        spaceDid: did,
        spaceType: DRIVE_SPACE_TYPE,
      })
    } catch (error) {
      if (isUnsupportedMethodError(error)) throw new SpacesUnavailableError()
      throw error
    }
    const mine = spaces.spaces.find(
      space => space.space === driveSpaceRef(did),
    )
    if (!mine) return null
    return SpaceClient.openSpace(drive, driveSpaceRef(did), {
      agent: client.agent,
    })
  })()

  openedSpaces.set(did, pending)
  try {
    return await pending
  } catch (error) {
    openedSpaces.delete(did)
    throw error
  }
}

/** Forgets a cached space, after it is created or the account changes. */
export function forgetDriveSpace(did?: string): void {
  if (did) openedSpaces.delete(did)
  else openedSpaces.clear()
}

/**
 * Creates the account's Drive space and opens it. Throws
 * {@link SpacesUnavailableError} where Spaces are not implemented.
 */
export async function createDriveSpace(
  client: Client,
): Promise<SpaceClient> {
  const did = client.assertDid
  try {
    const space = await SpaceClient.createSpace(client.agent, drive, {
      policy: personalspace.policy.$build({}),
    })
    openedSpaces.set(did, Promise.resolve(space))
    return space
  } catch (error) {
    if (isUnsupportedMethodError(error)) throw new SpacesUnavailableError()
    throw error
  }
}
