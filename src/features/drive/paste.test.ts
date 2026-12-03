import {decodePaste, encodePaste, languageForName} from './paste'

describe('paste round-trip', () => {
  it.each([
    ['empty', ''],
    ['ascii', 'hello, paste\nsecond line'],
    ['unicode', 'witchsky 🔮 — “quoted” ünïcode'],
    ['multiline 100 KiB', `${'a'.repeat(99)}\n`.repeat(1024)],
  ])('survives %s, unencrypted', async (_name, text) => {
    const bytes = await encodePaste({text, encrypted: false})
    await expect(
      decodePaste({bytes, encrypted: false, passphrase: undefined}),
    ).resolves.toBe(text)
  })

  it('survives unicode and a large input when encrypted', async () => {
    const text = `${'witchsky 🔮\n'.repeat(8192)}`
    const bytes = await encodePaste({
      text,
      encrypted: true,
      passphrase: 'passphrase-1',
    })
    await expect(
      decodePaste({bytes, encrypted: true, passphrase: 'passphrase-1'}),
    ).resolves.toBe(text)
  })

  it('rejects a wrong passphrase', async () => {
    const bytes = await encodePaste({
      text: 'secret',
      encrypted: true,
      passphrase: 'right',
    })
    await expect(
      decodePaste({bytes, encrypted: true, passphrase: 'wrong'}),
    ).rejects.toThrow('Incorrect passphrase')
  })

  it('rejects an encrypted paste with no passphrase at all', async () => {
    const bytes = await encodePaste({
      text: 'secret',
      encrypted: true,
      passphrase: 'right',
    })
    await expect(
      decodePaste({bytes, encrypted: true, passphrase: undefined}),
    ).rejects.toThrow('Incorrect passphrase')
  })

  it('compresses enough that a repetitive paste is far smaller', async () => {
    const text = 'a'.repeat(100_000)
    const bytes = await encodePaste({text, encrypted: false})
    expect(bytes.length).toBeLessThan(text.length / 10)
  })
})

describe('languageForName', () => {
  it.each([
    ['notes.md', 'markdown'],
    ['main.rs', 'rust'],
    ['app.tsx', 'js'],
    ['script.sh', 'shell'],
    ['data.json', 'json'],
    ['no-extension', 'text'],
    ['trailing.', 'text'],
    ['weird.xyz', 'text'],
  ])('%s is %s', (name, language) => {
    expect(languageForName(name)).toBe(language)
  })
})
