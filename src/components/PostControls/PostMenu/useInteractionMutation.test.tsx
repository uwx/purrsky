import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {renderHook, waitFor} from '@testing-library/react-native'

import {
  useBiteMutation,
  useExplodeMutation,
  usePokeMutation,
} from './useInteractionMutation'

type InteractionInput = {
  repo: string
  collection: string
  rkey: string
  validate: boolean
  record: {$type: string; subject: string}
}
const mockPutRecord = jest.fn<
  Promise<{uri: string; cid: string}>,
  [InteractionInput]
>()

jest.mock('#/state/session', () => ({
  usePdsClient: () => ({
    assertDid: 'did:plc:me',
    call: (_def: unknown, input: InteractionInput) => mockPutRecord(input),
  }),
}))
jest.mock('#/lexicons', () => ({com: {atproto: {repo: {putRecord: {}}}}}))

function renderMutation(
  useHook: (subject: string) => {mutate: () => void},
  subject: string,
) {
  const queryClient = new QueryClient()
  return renderHook(() => useHook(subject), {
    wrapper: ({children}) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
}

beforeEach(() => {
  mockPutRecord.mockReset()
  mockPutRecord.mockResolvedValue({uri: 'at://fake', cid: 'bafyfake'})
})

it('writes the wafrn bite record for the post', async () => {
  const {result} = renderMutation(
    useBiteMutation,
    'at://did:plc:author/app.bsky.feed.post/3kabc',
  )

  result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalled())
  expect(mockPutRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      repo: 'did:plc:me',
      collection: 'net.wafrn.feed.bite',
      rkey: expect.stringMatching(/^[2-7][a-z2-7]{12}$/),
      validate: false,
      record: expect.objectContaining({
        $type: 'net.wafrn.feed.bite',
        subject: 'at://did:plc:author/app.bsky.feed.post/3kabc',
      }),
    }),
  )
})

it('bites a profile with the bare at-uri as the subject', async () => {
  const {result} = renderMutation(useBiteMutation, 'at://did:plc:author')

  result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalled())
  expect(mockPutRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      record: expect.objectContaining({subject: 'at://did:plc:author'}),
    }),
  )
})

it('writes the wafrn explode record for the post', async () => {
  const {result} = renderMutation(
    useExplodeMutation,
    'at://did:plc:author/app.bsky.feed.post/3kabc',
  )

  result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalled())
  expect(mockPutRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      repo: 'did:plc:me',
      collection: 'net.wafrn.feed.explode',
      rkey: expect.stringMatching(/^[2-7][a-z2-7]{12}$/),
      validate: false,
      record: expect.objectContaining({
        $type: 'net.wafrn.feed.explode',
        subject: 'at://did:plc:author/app.bsky.feed.post/3kabc',
      }),
    }),
  )
})

it('explodes a profile with the bare at-uri as the subject', async () => {
  const {result} = renderMutation(useExplodeMutation, 'at://did:plc:author')

  result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalled())
  expect(mockPutRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      record: expect.objectContaining({subject: 'at://did:plc:author'}),
    }),
  )
})

it('pokes a profile with the bare did as the subject', async () => {
  const {result} = renderMutation(usePokeMutation, 'did:plc:author')

  result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalled())
  expect(mockPutRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      repo: 'did:plc:me',
      collection: 'xyz.atpoke.graph.poke',
      rkey: expect.stringMatching(/^[2-7][a-z2-7]{12}$/),
      validate: false,
      record: expect.objectContaining({
        $type: 'xyz.atpoke.graph.poke',
        subject: 'did:plc:author',
      }),
    }),
  )
})

it('uses a fresh tid for every interaction', async () => {
  renderMutation(
    useBiteMutation,
    'at://did:plc:author/app.bsky.feed.post/3kabc',
  ).result.current.mutate()
  renderMutation(
    useExplodeMutation,
    'at://did:plc:author',
  ).result.current.mutate()
  renderMutation(usePokeMutation, 'did:plc:author').result.current.mutate()

  await waitFor(() => expect(mockPutRecord).toHaveBeenCalledTimes(3))
  const rkeys = mockPutRecord.mock.calls.map(([input]) => input.rkey)
  expect(new Set(rkeys).size).toBe(3)
})
