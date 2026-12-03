import {SpacePermission} from '@atproto/oauth-scopes'
import {type DidString, isValidDid} from '@atproto/syntax'

import {DRIVE_SPACE_COLLECTIONS, UPLOAD_COLLECTION} from '#/features/drive/constants'
import {
  hasOAuthPermission,
  hasOAuthSpaceScope,
  OPTIONAL_OAUTH_SCOPES,
} from './oauth-config'

const DID_STRING = 'did:plc:abcdefghijklmnopqrstuvwx'

/**
 * The branded DID the parser accepts. Narrowing through `isValidDid` gives the
 * brand without an unchecked assertion.
 */
function didBrand(): DidString {
  if (!isValidDid(DID_STRING)) throw new Error('test DID is not a DID')
  return DID_STRING
}

const DID = didBrand()

/**
 * The grant as an authorization server issues it: `self` resolved to the
 * user's DID, and a bare grant's collections filled in from the space type's
 * declaration. These are the two steps that make a stored scope string mean
 * something, and the two a substring check gets wrong.
 */
function asIssued(scope: string, did: DidString = DID) {
  return SpacePermission.fromString(scope)!
    .withResolvedAuthority(did)
    .withDefaultCollections(DRIVE_SPACE_COLLECTIONS)
}

function covers(scope: string, did: DidString = DID) {
  const granted = asIssued(scope, did)
  const base = {
    spaceType: 'racing.puppykitty.drive',
    authority: did,
    skey: 'self',
  } as const
  return {
    create: granted.matches({
      ...base,
      action: 'create',
      collection: UPLOAD_COLLECTION,
    }),
    delete: granted.matches({
      ...base,
      action: 'delete',
      collection: UPLOAD_COLLECTION,
    }),
    // getDelegationToken asserts a full read.
    read: granted.matches({...base, action: 'read'}),
    // createSpace asserts manage=create.
    manageCreate: granted.matches({...base, manage: 'create'}),
    // listSpaces, filtered to the account's own DID and the Drive type.
    list: granted.matches({
      spaceType: 'racing.puppykitty.drive',
      authority: did,
      skey: '*',
      action: 'read_self',
    }),
  }
}

describe('the Drive space grant', () => {
  it('requests manage=create alongside full record access', () => {
    expect(OPTIONAL_OAUTH_SCOPES.drive).toBe(
      'space:racing.puppykitty.drive?manage=create',
    )
  })

  it('covers every call the Drive makes', () => {
    const c = covers(OPTIONAL_OAUTH_SCOPES.drive)
    expect(c).toEqual({
      create: true,
      delete: true,
      read: true,
      manageCreate: true,
      list: true,
    })
  })

  /*
   * The regression this test exists for: `action=read_self` grants no writes at
   * all, so uploads, pastes and deletes were rejected while the scope still
   * *looked* like it named the Drive space.
   */
  it('would not be satisfied by a read_self-only grant', () => {
    const c = covers(`space:racing.puppykitty.drive?action=read_self`)
    expect(c.create).toBe(false)
    expect(c.delete).toBe(false)
    expect(c.manageCreate).toBe(false)
    expect(c.read).toBe(false)
  })

  it('is not satisfied by the app-wide transition grant', () => {
    expect(hasOAuthSpaceScope('atproto transition:generic', DID)).toBe(false)
  })
})

describe('hasOAuthSpaceScope', () => {
  it('accepts the requested grant', () => {
    expect(hasOAuthSpaceScope(OPTIONAL_OAUTH_SCOPES.drive, DID)).toBe(true)
  })

  it('accepts a grant issued with collections spelled out', () => {
    const scope = `space:racing.puppykitty.drive?authority=${DID}&collection=blue.zio.atfile.upload&collection=blue.zio.atfile.lock`
    expect(hasOAuthSpaceScope(scope, DID)).toBe(true)
  })

  it('rejects another space type', () => {
    expect(hasOAuthSpaceScope('space:blue.zio.drive?manage=create', DID)).toBe(
      false,
    )
  })

  it('rejects another authority', () => {
    expect(
      hasOAuthSpaceScope(
        'space:racing.puppykitty.drive?authority=did:plc:zzzzzzzzzzzzzzzzzzzzzz&manage=create',
        DID,
      ),
    ).toBe(false)
  })

  it('rejects a read-only grant, which cannot write the Drive', () => {
    expect(
      hasOAuthSpaceScope('space:racing.puppykitty.drive?action=read', DID),
    ).toBe(false)
  })

  it('rejects when the account DID is not a DID', () => {
    expect(hasOAuthSpaceScope(OPTIONAL_OAUTH_SCOPES.drive, 'not-a-did')).toBe(
      false,
    )
  })

  it('finds the grant among other scopes', () => {
    expect(
      hasOAuthSpaceScope(
        `atproto transition:generic space:racing.puppykitty.drive?manage=create`,
        DID,
      ),
    ).toBe(true)
  })
})

describe('the existing permissions still behave', () => {
  it('finds a handle grant', () => {
    expect(hasOAuthPermission('identity:handle', 'handle')).toBe(true)
    expect(hasOAuthPermission('atproto', 'handle')).toBe(false)
  })

  it('finds an email grant', () => {
    expect(hasOAuthPermission('account:email?action=manage', 'email')).toBe(
      true,
    )
    expect(
      hasOAuthPermission(
        'transition:generic transition:email',
        'email',
      ),
    ).toBe(true)
  })
})
