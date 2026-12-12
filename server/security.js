import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

function getEncryptionKey() {
  const configuredKey = process.env.TOKEN_ENCRYPTION_KEY ?? ''
  const key = /^[\da-f]{64}$/i.test(configuredKey)
    ? Buffer.from(configuredKey, 'hex')
    : Buffer.from(configuredKey, 'base64')

  if (key.length !== 32) {
    throw new Error(
      'TOKEN_ENCRYPTION_KEY must be a 32-byte base64 or 64-character hexadecimal key.'
    )
  }

  return key
}

export function encryptSecret(value) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ])

  return [
    iv.toString('base64'),
    cipher.getAuthTag().toString('base64'),
    encrypted.toString('base64'),
  ].join('.')
}

export function decryptSecret(value) {
  const [encodedIv, encodedTag, encodedData] = value.split('.')
  if (!encodedIv || !encodedTag || !encodedData) {
    throw new Error('Stored integration credentials have an invalid format.')
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(encodedIv, 'base64')
  )
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64'))

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encodedData, 'base64')),
    decipher.final(),
  ])

  return JSON.parse(decrypted.toString('utf8'))
}

export function hashState(value) {
  return createHash('sha256').update(value).digest('hex')
}
