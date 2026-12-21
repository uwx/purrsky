import {sortAndAnnotateThreadItems} from '#/state/queries/usePostThread/traversal'
import {type ApiThreadItem} from '#/state/queries/usePostThread/types'

jest.mock('#/storage/hooks/dev-mode', () => ({isDevMode: () => false}))
jest.mock('@bsky/sdk/moderation', () => ({
  moderatePost: () => ({ui: () => ({blurs: [], filters: []})}),
}))

it('indents only forks and carries their rails through single replies', () => {
  const uri = (id: string) => `at://did:plc:op/app.bsky.feed.post/${id}`
  function post(id: string, depth: number, parent: string, moreReplies = 0) {
    return {
      uri: uri(id),
      depth,
      value: {
        $type: 'app.bsky.unspecced.defs#threadItemPost',
        moreReplies,
        post: {
          uri: uri(id),
          author: {did: 'did:plc:op', handle: 'op.test'},
          record: {reply: {parent: {uri: uri(parent)}}},
        },
      },
    } as unknown as ApiThreadItem
  }

  const {threadItems} = sortAndAnnotateThreadItems(
    [
      post('a', 1, 'root'),
      post('b', 2, 'a'),
      post('c', 3, 'b'),
      post('d', 4, 'c'),
      post('e', 3, 'b'),
      post('f', 4, 'e', 2),
    ],
    {
      view: 'tree',
      threadgateHiddenReplies: new Set(),
      moderationOpts: {} as never,
    },
  )
  // Returning to an earlier branch starts a fresh author row.
  expect(
    threadItems
      .filter(item => item.type === 'threadPost' && item.ui.followsSameAuthor)
      .map(item => item.key),
  ).toEqual(['b', 'c', 'd', 'f'].map(uri))
  expect(
    threadItems.map(item => {
      if (item.type === 'readMore') return ['more', item.indent]
      if (item.type !== 'threadPost') return item.type
      const {indent, straightReply, skippedIndentIndices} = item.ui
      return [item.depth, indent, straightReply, [...skippedIndentIndices]]
    }),
  ).toEqual([
    [1, 1, false, []],
    [2, 1, true, []],
    [3, 2, false, []],
    [4, 2, true, []],
    [3, 2, false, [0]],
    [4, 2, true, [0]],
    ['more', 2],
  ])
})
