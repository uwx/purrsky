import {
  useMutation,
  useIsMutating,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {useLingui} from '@lingui/react/macro'

import {View, type ViewStyle, type StyleProp} from 'react-native'
import * as Menu from '#/components/Menu'
import {XrpcResponseError} from '@atproto/lex'
import {useConstellationInstance} from '#/state/preferences/constellation-instance'
import {constellationCounts} from '#/state/queries/constellation'
import {getOAuthScope} from '#/state/session/oauth-scopes'
import {
  usePdsClient,
  useRequireAuth,
  useSession,
  useSessionApi,
} from '#/state/session'
import {useTheme} from '#/alf'
import * as Toast from '#/components/Toast'
import {com} from '#/lexicons'
import {DislikeFilled, DislikeOutline} from './DislikeIcon'
import {
  PostControlButton,
  PostControlButtonIcon,
  PostControlButtonText,
} from './PostControlButton'
import {useFormatPostStatCount} from './util'

const collection = 'net.bisks.dislike'
const staleTime = 60_000
type ViewerRecords = Record<string, string[]>

async function publicRead<T>(url: URL, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error('Dislike lookup failed')
  return response.json()
}

async function countDislikes(instance: string, uri: string): Promise<number> {
  const {dislikeCount} = await constellationCounts(instance, {target: uri})
  return dislikeCount
}

async function listDislikes(did: string, service: string, signal: AbortSignal) {
  const url = new URL('/xrpc/com.atproto.repo.listRecords', service)
  url.search = new URLSearchParams({
    repo: did,
    collection,
    limit: '100',
  }).toString()
  const mine: ViewerRecords = {}
  const prefix = `at://${did}/${collection}/`
  const cursors = new Set<string>()
  while (true) {
    const {records, cursor} = await publicRead<{
      records: {uri?: string; value?: {subject?: {uri?: string}}}[]
      cursor?: string
    }>(url, signal)
    for (const record of records) {
      const subject = record.value?.subject?.uri
      if (
        typeof subject !== 'string' ||
        !subject.startsWith('at://') ||
        !record.uri?.startsWith(prefix)
      )
        continue
      const rkey = record.uri.slice(prefix.length)
      if (rkey && !rkey.includes('/')) (mine[subject] ??= []).push(rkey)
    }
    if (!cursor) return mine
    if (cursors.has(cursor)) throw new Error('Repeated dislike cursor')
    cursors.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
}

export function DislikeButton({
  uri,
  cid,
  big,
  blocked,
  menu,
  menuOnly,
  style,
}: {
  uri: string
  cid: string
  big?: boolean
  blocked: boolean
  menu?: boolean
  menuOnly?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const {currentAccount} = useSession()
  const requireAuth = useRequireAuth()
  const pds = usePdsClient()
  const {reauthenticateAccount} = useSessionApi()
  const client = useQueryClient()
  const theme = useTheme()
  const {t} = useLingui()
  const format = useFormatPostStatCount()
  const instance = useConstellationInstance()
  const did = currentAccount?.did
  const service = currentAccount?.pdsUrl ?? currentAccount?.service
  const viewerKey = ['ceesky-dislikes', 'viewer', did] as const
  const countKey = ['ceesky-dislikes', 'count', instance, uri] as const
  const mutationKey = ['ceesky-dislikes', 'toggle', did, uri] as const
  const viewerOptions = {
    queryKey: viewerKey,
    queryFn: ({signal}: {signal: AbortSignal}) => {
      if (!did || !service) throw new Error('Missing account')
      return listDislikes(did, service, signal)
    },
    staleTime,
    retry: false,
  }
  const viewer = useQuery({...viewerOptions, enabled: Boolean(did && service)})
  const count = useQuery({
    queryKey: countKey,
    queryFn: () => countDislikes(instance, uri),
    staleTime,
    retry: false,
  })
  const selected = Boolean(viewer.data?.[uri]?.length)
  const mutating = useIsMutating({mutationKey}) > 0
  const busy = mutating || (viewer.isPending && viewer.isFetching)
  const toggle = useMutation({
    mutationKey,
    retry: false,
    mutationFn: async (remove: boolean) => {
      if (!did) throw new Error('Missing account')
      const records = await client.fetchQuery(viewerOptions)
      const keys = records[uri] ?? []
      if (remove !== Boolean(keys.length)) return
      let next: string[] = []
      if (remove) {
        for (const rkey of keys) {
          await pds.call(com.atproto.repo.deleteRecord, {
            repo: did,
            collection,
            rkey,
          })
        }
      } else {
        const result = await pds.call(com.atproto.repo.createRecord, {
          repo: did,
          collection,
          record: {
            $type: collection,
            subject: {uri, cid},
            createdAt: new Date().toISOString(),
          },
        })
        next = [result.uri.slice(result.uri.lastIndexOf('/') + 1)]
      }
      await Promise.all([
        client.cancelQueries({queryKey: viewerKey}),
        client.cancelQueries({queryKey: countKey}),
      ])
      client.setQueryData<ViewerRecords>(viewerKey, old => ({
        ...old,
        [uri]: next,
      }))
      client.setQueryData<number>(countKey, old =>
        old === undefined
          ? undefined
          : Math.max(0, old + next.length - keys.length),
      )
      if (client.getQueryData(countKey) === undefined)
        void client.invalidateQueries({queryKey: countKey})
    },
    onError(error) {
      void client.invalidateQueries({queryKey: viewerKey})
      void client.invalidateQueries({queryKey: countKey})
      if (
        did &&
        error instanceof XrpcResponseError &&
        ((error.error === 'InsufficientScope' &&
          !error.message.includes('rpc:')) ||
          /missing required scope.*repo:net\.bisks\.dislike\b/i.test(
            error.message,
          ))
      ) {
        Toast.show(
          <Toast.Outer>
            <Toast.Icon />
            <Toast.Text>{t`Allow Witchsky to create and delete public dislike records on your account.`}</Toast.Text>
            <Toast.Action
              label={t`Review access`}
              onPress={() => {
                if (!currentAccount) return
                void reauthenticateAccount(currentAccount, {
                  scope: getOAuthScope(['dislikes']),
                  directOAuth: true,
                }).catch(() => {
                  Toast.show(
                    t`Couldn’t open your provider’s permission screen. Try again.`,
                    {type: 'error'},
                  )
                })
              }}>{t`Review access`}</Toast.Action>
          </Toast.Outer>,
          {type: 'warning', duration: 20000},
        )
        return
      }
      Toast.show(t`Couldn’t update your dislike. ${error.message}`, {
        type: 'error',
      })
    },
  })
  const label = selected ? t`Remove dislike` : t`Dislike post`
  const total =
    count.data === undefined
      ? undefined
      : Math.max(count.data, viewer.data?.[uri]?.length ?? 0)
  const onPress = () =>
    requireAuth(() => {
      if (blocked)
        return Toast.show(t`Cannot interact with a blocked user`, {
          type: 'warning',
        })
      if (!client.isMutating({mutationKey})) toggle.mutate(selected)
    })
  // In the actions row the button is always available; in the overflow menu it
  // only appears when it is not already visible in the row.
  const quick = menu ? selected || (total ?? 0) > 0 : true
  if (menu) {
    if (quick && !menuOnly) return null
    return (
      <Menu.Item
        testID="dislikeMenuItem"
        label={label}
        disabled={busy}
        onPress={onPress}>
        <Menu.ItemText>{label}</Menu.ItemText>
        <Menu.ItemIcon
          icon={selected ? DislikeFilled : DislikeOutline}
          position="right"
        />
      </Menu.Item>
    )
  }
  if (!quick) return null
  return (
    <View style={style}>
      <PostControlButton
        testID="dislikeBtn"
        label={
          total === undefined
            ? label
            : total === 1
              ? t`${label} (1 dislike)`
              : t`${label} (${total} dislikes)`
        }
        big={big}
        active={selected}
        activeColor={theme.palette.primary_500}
        disabled={busy}
        accessibilityState={{selected, busy}}
        onPress={onPress}>
        <PostControlButtonIcon
          icon={selected ? DislikeFilled : DislikeOutline}
        />
        {total !== undefined && total > 0 && (
          <PostControlButtonText testID="dislikeCount">
            {format(total)}
          </PostControlButtonText>
        )}
      </PostControlButton>
    </View>
  )
}
