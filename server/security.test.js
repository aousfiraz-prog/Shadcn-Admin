import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { decryptSecret, encryptSecret, hashState } from './security.js'

test('integration credentials are encrypted and round-trip', () => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64')
  const credentials = {
    accessToken: 'secret-token',
    refreshToken: 'refresh-token',
  }

  const encrypted = encryptSecret(credentials)

  assert.notEqual(encrypted, JSON.stringify(credentials))
  assert.deepEqual(decryptSecret(encrypted), credentials)
})

test('encrypted credentials reject tampering', () => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64')
  const encrypted = encryptSecret({ accessToken: 'secret-token' })
  const [iv, tag, data] = encrypted.split('.')
  const tampered = `${iv}.${tag}.${Buffer.from(data, 'base64').toString('hex')}`

  assert.throws(() => decryptSecret(tampered))
})

test('OAuth state is stored as a one-way digest', () => {
  assert.notEqual(hashState('random-state-value'), 'random-state-value')
  assert.equal(hashState('same-state'), hashState('same-state'))
})
