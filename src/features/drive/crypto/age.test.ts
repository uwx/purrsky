import {Decrypter, Encrypter} from 'age-encryption'

import {
  decrypt,
  encrypt,
  generatePassphrase,
  INCORRECT_PASSPHRASE,
} from './age'

/**
 * The reference `age-encryption` library is what atpaste runs, so this is the
 * real interoperability contract: it must decrypt our files and we must
 * decrypt its, at every chunk boundary.
 */
async function referenceEncrypt(
  plaintext: string,
  passphrase: string,
): Promise<Uint8Array> {
  const encrypter = new Encrypter()
  encrypter.setPassphrase(passphrase)
  return new Uint8Array(await encrypter.encrypt(plaintext))
}

async function referenceDecrypt(
  ciphertext: Uint8Array,
  passphrase: string,
): Promise<Uint8Array> {
  const decrypter = new Decrypter()
  decrypter.addPassphrase(passphrase)
  return new Uint8Array(await decrypter.decrypt(ciphertext))
}


/*
 * scrypt at the format's work factor (2^18) is deliberately slow: roughly a
 * second per key derivation, and this suite derives one per direction per
 * chunk size. The timeout covers that rather than hiding a hang.
 */
jest.setTimeout(120_000)

describe('age v1 interoperability', () => {
  const passphrase = 'test-passphrase-abc123'

  it('is decrypted by age-encryption', async () => {
    const ciphertext = await encrypt(
      new TextEncoder().encode('hello, age'),
      passphrase,
    )
    const out = await referenceDecrypt(ciphertext, passphrase)
    expect(new TextDecoder().decode(out)).toBe('hello, age')
  })

  it('decrypts what age-encryption wrote', async () => {
    const ciphertext = await referenceEncrypt('hello, age', passphrase)
    const out = await decrypt(ciphertext, passphrase)
    expect(new TextDecoder().decode(out)).toBe('hello, age')
  })

  it('writes the version line and a single scrypt stanza', async () => {
    const ciphertext = await encrypt(
      new TextEncoder().encode('x'),
      passphrase,
    )
    const header = new TextDecoder().decode(ciphertext).split('\n')
    expect(header[0]).toBe('age-encryption.org/v1')
    expect(header[1]).toMatch(/^-> scrypt [A-Za-z0-9+/]{22} 18$/)
  })

  it('rejects a wrong passphrase', async () => {
    const ciphertext = await encrypt(
      new TextEncoder().encode('secret'),
      passphrase,
    )
    await expect(decrypt(ciphertext, passphrase + 'x')).rejects.toThrow(
      INCORRECT_PASSPHRASE,
    )
  })

  it('keeps encoding and decoding across chunk boundaries', async () => {
    for (const size of [0, 1, 100, 65535, 65536, 65537, 131072, 131073]) {
      const ascii = 'a'.repeat(size)
      const plaintext = new TextEncoder().encode(ascii)

      const ours = await encrypt(plaintext, passphrase)
      expect(await referenceDecrypt(ours, passphrase)).toEqual(plaintext)

      const theirs = await referenceEncrypt(ascii, passphrase)
      expect(await decrypt(theirs, passphrase)).toEqual(plaintext)
    }
  })
})

describe('generatePassphrase', () => {
  it('returns 22 base58 characters', () => {
    const passphrase = generatePassphrase()
    expect(passphrase).toMatch(/^[1-9A-HJ-NP-Za-km-z]{22}$/)
  })

  it('does not repeat', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 64; i++) seen.add(generatePassphrase())
    expect(seen.size).toBe(64)
  })
})
