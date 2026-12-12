import z from 'zod'

export const integrationProviders = [
  'github',
  'gitlab',
  'google',
  'telegram',
  'whatsapp',
] as const

export type IntegrationProvider = (typeof integrationProviders)[number]

const integrationSchema = z.object({
  provider: z.union([z.enum(integrationProviders), z.literal('zoom')]),
  displayName: z.string(),
  connectedAt: z.string(),
})

const authorizationSchema = z.object({
  authorizationUrl: z.string().url(),
})

const integrationsSchema = z.array(integrationSchema)

const apiOrigin = import.meta.env.VITE_INTEGRATIONS_API_URL?.replace(/\/$/, '')

export const isIntegrationApiConfigured =
  import.meta.env.DEV || Boolean(apiOrigin)

async function requestApi(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<unknown> {
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (init.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${apiOrigin ?? ''}/api${path}`, {
    ...init,
    headers,
  })

  if (response.status === 204) return undefined

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'string'
        ? data.error
        : 'The integration API request failed.'
    throw new Error(message)
  }

  return data
}

export async function getIntegrations(token: string) {
  return integrationsSchema.parse(await requestApi(token, '/integrations'))
}

export async function getOAuthAuthorizationUrl(
  token: string,
  provider: 'github' | 'gitlab' | 'google'
) {
  const result = authorizationSchema.parse(
    await requestApi(token, `/integrations/${provider}/connect`, {
      method: 'POST',
    })
  )

  return result.authorizationUrl
}

export async function connectTelegram(token: string, botToken: string) {
  await requestApi(token, '/integrations/telegram', {
    method: 'POST',
    body: JSON.stringify({ token: botToken }),
  })
}

export async function connectWhatsApp(
  token: string,
  data: { code: string; wabaId: string; phoneNumberId: string }
) {
  await requestApi(token, '/integrations/whatsapp/complete', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function disconnectIntegration(
  token: string,
  provider: IntegrationProvider
) {
  await requestApi(token, `/integrations/${provider}`, { method: 'DELETE' })
}
