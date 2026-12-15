import {
  DEFAULT_ONEKO_PREFS,
  parseBubbleText,
  resolveOnekoOptions,
} from './config'

describe('resolveOnekoOptions', () => {
  it('passes defaults through untouched', () => {
    const opts = resolveOnekoOptions(DEFAULT_ONEKO_PREFS)
    expect(opts.skin).toBe('classic')
    expect(opts.spriteSrc).toBeUndefined()
    expect(opts.scale).toBe(1)
    expect(opts.speed).toBe(10)
    expect(opts.bubbleText).toBeUndefined()
    expect(opts.storageKey).toBe('witchsky:oneko')
    expect(opts.persistPosition).toBe(true)
  })

  it('clamps numeric ranges and wraps hue', () => {
    const opts = resolveOnekoOptions({
      ...DEFAULT_ONEKO_PREFS,
      scale: 99,
      speed: 0,
      opacity: -1,
      hueRotate: 720,
      freerunChance: 2,
      volume: Number.NaN,
    })
    expect(opts.scale).toBe(3)
    expect(opts.speed).toBe(1)
    expect(opts.opacity).toBe(0)
    expect(opts.hueRotate).toBe(0)
    expect(opts.freerunChance).toBe(1)
    // NaN falls back to the default rather than poisoning the engine.
    expect(opts.volume).toBe(DEFAULT_ONEKO_PREFS.volume)
  })

  it('falls back to classic for unknown skins', () => {
    expect(
      resolveOnekoOptions({...DEFAULT_ONEKO_PREFS, skin: 'nope'}).skin,
    ).toBe('classic')
    expect(
      resolveOnekoOptions({...DEFAULT_ONEKO_PREFS, skin: 'tuxedo'}).skin,
    ).toBe('tuxedo')
  })

  it('lets a valid custom sprite override the coat', () => {
    const opts = resolveOnekoOptions({
      ...DEFAULT_ONEKO_PREFS,
      skin: 'tuxedo',
      spriteSrc: '  https://example.com/cat.png  ',
    })
    expect(opts.spriteSrc).toBe('https://example.com/cat.png')
    expect(opts.skin).toBeUndefined()
  })

  it('rejects unusable sprite URLs', () => {
    for (const spriteSrc of [
      'data:image/png;base64,AAAA',
      '//example.com/cat.png',
      'cat.png',
      'https://example.com/a b.png',
      `https://example.com/${'a'.repeat(2100)}.png`,
    ]) {
      const opts = resolveOnekoOptions({...DEFAULT_ONEKO_PREFS, spriteSrc})
      expect(opts.spriteSrc).toBeUndefined()
      expect(opts.skin).toBe('classic')
    }
    // Root-relative hosted sheets are fine.
    expect(
      resolveOnekoOptions({...DEFAULT_ONEKO_PREFS, spriteSrc: '/cat.png'})
        .spriteSrc,
    ).toBe('/cat.png')
  })

  it('parses custom thoughts with studio caps', () => {
    expect(parseBubbleText('  mrrp? \n\nnap time\r\n')).toEqual([
      'mrrp?',
      'nap time',
    ])
    const many = Array.from({length: 60}, (_, i) => `thought ${i}`).join('\n')
    expect(parseBubbleText(many)).toHaveLength(50)
    expect(parseBubbleText('x'.repeat(200))[0]).toHaveLength(120)
    expect(parseBubbleText('')).toEqual([])

    const opts = resolveOnekoOptions({
      ...DEFAULT_ONEKO_PREFS,
      bubbleText: 'treat inspection',
    })
    expect(opts.bubbleText).toEqual(['treat inspection'])
  })
})
