import {useQuery} from '@tanstack/react-query'

import {STALE} from '#/state/queries'
import {createQueryKey} from '#/state/queries/util'
import {usePdsClient, useSession} from '#/state/session'
import {openDriveSpace, SpacesUnavailableError} from './space'

export type DriveAvailability =
  | {state: 'loading'}
  /** The PDS serves Spaces; private mode is usable. */
  | {state: 'spaces'}
  /** The PDS does not serve Spaces: private mode is disabled with a reason. */
  | {state: 'no-spaces'}
  /** Spaces exist but the grant does not cover them. */
  | {state: 'no-grant'}

function isAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  if ('status' in error && error.status === 401) return true
  if ('error' in error && error.error === 'AuthRequired') return true
  if ('auth' in error && error.auth === true) return true
  return false
}

/**
 * Whether private storage can be used: whether the PDS implements Spaces at
 * all, and whether this session's grant reaches them.
 *
 * Reading the space list needs the space grant, so an auth failure means the
 * grant is missing rather than the PDS being unsupported; a
 * `MethodNotImplemented` (or 404/501) is what says the PDS has no Spaces.
 */
export function useDriveAvailability(): DriveAvailability {
  const pdsClient = usePdsClient()
  const {currentAccount} = useSession()
  const did = currentAccount?.did

  const query = useQuery({
    queryKey: createQueryKey('drive-availability', {did: did ?? ''}),
    queryFn: async () => {
      try {
        await openDriveSpace(pdsClient)
        return 'spaces' as const
      } catch (error) {
        if (error instanceof SpacesUnavailableError) return 'no-spaces' as const
        if (isAuthError(error)) return 'no-grant' as const
        throw error
      }
    },
    enabled: !!did,
    staleTime: STALE.MINUTES.FIVE,
    retry: false,
  })

  if (!did) return {state: 'no-grant'}
  if (query.isError) return {state: 'no-grant'}
  if (!query.data) return {state: 'loading'}
  if (query.data === 'no-spaces') return {state: 'no-spaces'}
  if (query.data === 'no-grant') return {state: 'no-grant'}
  return {state: 'spaces'}
}
