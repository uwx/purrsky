import {type AnyProfileView} from '#/types/bsky/profile'
import {shouldShowMdniBadge} from './checker'

const profile = (displayName?: string, description?: string) =>
  ({
    did: 'did:plc:x',
    handle: 'x.test',
    displayName,
    description,
  }) as unknown as AnyProfileView

it.each([
  'minors dni',
  'MDNI',
  '18+ only',
  'adults only, no minors',
  'under 18 dni',
])('flags an explicit restriction: %s', text => {
  expect(shouldShowMdniBadge(profile(text))).toBe(true)
  expect(shouldShowMdniBadge(profile(undefined, text))).toBe(true)
})

it('flags an emoji-only declaration in the bio', () => {
  expect(shouldShowMdniBadge(profile(undefined, '🔞'))).toBe(true)
})

it.each([
  "don't use mdni on my account",
  'what does MDNI mean?',
  'minors are welcome here',
  "isn't mdni annoying",
])('ignores discussion and negation: %s', text => {
  expect(shouldShowMdniBadge(profile(undefined, text))).toBe(false)
})

it('skips the badge when the name already carries the emoji', () => {
  expect(shouldShowMdniBadge(profile('Nova 🔞'))).toBe(false)
})

it('sees through quoted and linked text', () => {
  expect(
    shouldShowMdniBadge(
      profile(undefined, '"minors dni" https://example.com/a/minors-dni'),
    ),
  ).toBe(false)
})

it('requires a declaration somewhere', () => {
  expect(shouldShowMdniBadge(profile('Nova', 'just a person'))).toBe(false)
})
