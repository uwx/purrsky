import {type QueryClient} from '@tanstack/react-query'

import {
  playTile,
  TILE_CHECKS_TIMEOUT_MS,
  TileChecksTimeoutError,
  tileMayPlay,
} from './play'

const mockPaused = jest.fn<Promise<unknown>, unknown[]>()
const mockOrder: string[] = []

jest.mock('#/logger', () => ({logger: {warn: jest.fn()}}))
jest.mock('#/state/session', () => ({}))
jest.mock('#/components/Toast', () => ({}))
jest.mock('./policy', () => ({
  fetchTilesPaused: (...args: unknown[]) => {
    mockOrder.push('paused?')
    return mockPaused(...args)
  },
}))

const qc = {} as QueryClient

beforeEach(() => {
  mockOrder.length = 0
  mockPaused.mockReset().mockResolvedValue(false)
})

describe('tileMayPlay', () => {
  it('lets a tile play while tiles are on, whoever made it', async () => {
    await expect(tileMayPlay(qc)).resolves.toBe(undefined)
    expect(mockOrder).toEqual(['paused?'])
  })

  it('refuses while tiles are paused', async () => {
    mockPaused.mockResolvedValue({enabled: false})
    await expect(tileMayPlay(qc)).resolves.toBe('paused')
  })
})

describe('playTile', () => {
  const load = jest.fn(() => {
    mockOrder.push('load')
    return Promise.resolve('the tile')
  })
  beforeEach(() => load.mockClear())

  it('loads the tile only after the check has passed', async () => {
    await expect(playTile(qc, load)).resolves.toEqual({
      played: true,
      loaded: 'the tile',
    })
    expect(mockOrder).toEqual(['paused?', 'load'])
  })

  it('loads nothing while tiles are paused', async () => {
    mockPaused.mockResolvedValue({enabled: false})
    await expect(playTile(qc, load)).resolves.toEqual({
      played: false,
      refused: 'paused',
    })
    expect(load).not.toHaveBeenCalled()
  })

  it('leaves a failure to load to the caller', async () => {
    load.mockRejectedValueOnce(new Error('no loader'))
    await expect(playTile(qc, load)).rejects.toThrow('no loader')
  })

  it('gives up, and loads nothing, when the check never answers', async () => {
    jest.useFakeTimers()
    try {
      mockPaused.mockReturnValue(new Promise(() => {}))
      const played = playTile(qc, load)
      const outcome = expect(played).rejects.toBeInstanceOf(
        TileChecksTimeoutError,
      )
      await jest.advanceTimersByTimeAsync(TILE_CHECKS_TIMEOUT_MS + 1)
      await outcome
      expect(load).not.toHaveBeenCalled()
    } finally {
      jest.useRealTimers()
    }
  })
})
