import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import pg from 'pg'
import { verifyToken } from '@clerk/backend'
import { createOAuthAuthorizationUrl, oauthProviders } from './oauth.js'
import { encryptSecret, hashState } from './security.js'

const { Pool } = pg
const app = express()
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const apiOrigin = process.env.APP_ORIGIN?.replace(/\/$/, '')
const publicApiOrigin = process.env.API_PUBLIC_URL?.replace(/\/$/, '')

const supportedProviders = new Set([
  ...oauthProviders,
  'telegram',
  'whatsapp',
  'zoom',
])

app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin === apiOrigin) {
        callback(null, true)
        return
      }

      callback(new Error('Origin is not allowed by the integration API.'))
    },
  })
)
app.use(express.json({ limit: '16kb' }))

function requireEnvironment(...names) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) {
    throw new Error(`Missing server configuration: ${missing.join(', ')}`)
  }
}

function providerSettings(provider) {
  const settings = {
    github: {
      clientId: 'GITHUB_CLIENT_ID',
      clientSecret: 'GITHUB_CLIENT_SECRET',
    },
    gitlab: {
      clientId: 'GITLAB_CLIENT_ID',
      clientSecret: 'GITLAB_CLIENT_SECRET',
    },
    google: {
      clientId: 'GOOGLE_CLIENT_ID',
      clientSecret: 'GOOGLE_CLIENT_SECRET',
    },
  }[provider]

  if (!settings) {
    throw new Error('This provider does not use OAuth.')
  }

  requireEnvironment(settings.clientId, settings.clientSecret)
  return {
    clientId: process.env[settings.clientId],
    clientSecret: process.env[settings.clientSecret],
    callbackUrl: `${publicApiOrigin}/api/oauth/callback/${provider}`,
  }
}

function frontendResult(provider, status, reason) {
  const safeProvider = supportedProviders.has(provider) ? provider : 'unknown'
  const url = new URL('/apps', apiOrigin)
  url.searchParams.set('integration', safeProvider)
  url.searchParams.set('status', status)
  if (reason) url.searchParams.set('reason', reason)
  return url.toString()
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(15_000),
  })
  const body = await response.json().catch(() => null)

  if (!response.ok || !body) {
    throw new Error('The provider rejected the integration request.')
  }

  return body
}

async function saveIntegration({
  userId,
  provider,
  displayName,
  externalId,
  credentials,
  metadata = {},
}) {
  await pool.query(
    `INSERT INTO integrations
      (user_id, provider, display_name, external_id, credentials, metadata, connected_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (user_id, provider)
     DO UPDATE SET
       display_name = EXCLUDED.display_name,
       external_id = EXCLUDED.external_id,
       credentials = EXCLUDED.credentials,
       metadata = EXCLUDED.metadata,
       connected_at = NOW()`,
    [
      userId,
      provider,
      displayName,
      externalId,
      encryptSecret(credentials),
      metadata,
    ]
  )
}

function authenticatedUser() {
  return async (request, response, next) => {
    const authorization = request.get('authorization') ?? ''
    const match = authorization.match(/^Bearer (.+)$/i)

    if (!match) {
      response.status(401).json({ error: 'Sign in to connect an integration.' })
      return
    }

    try {
      const claims = await verifyToken(match[1], {
        secretKey: process.env.CLERK_SECRET_KEY,
        authorizedParties: [apiOrigin],
      })

      if (!claims.sub) {
        response.status(401).json({ error: 'The Clerk session is invalid.' })
        return
      }

      request.userId = claims.sub
      next()
    } catch {
      response.status(401).json({ error: 'The Clerk session is invalid or expired.' })
    }
  }
}

app.get('/api/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1')
    response.json({ status: 'ok' })
  } catch {
    response.status(503).json({ error: 'Database is unavailable.' })
  }
})

app.get('/api/integrations', authenticatedUser(), async (request, response) => {
  const result = await pool.query(
    `SELECT provider, display_name AS "displayName", connected_at AS "connectedAt"
     FROM integrations
     WHERE user_id = $1
     ORDER BY provider`,
    [request.userId]
  )

  response.json(result.rows)
})

app.post(
  '/api/integrations/:provider/connect',
  authenticatedUser(),
  async (request, response) => {
    const { provider } = request.params
    if (!oauthProviders.has(provider)) {
      response.status(404).json({ error: 'This provider does not use OAuth.' })
      return
    }

    try {
      const settings = providerSettings(provider)
      const state = randomBytes(32).toString('base64url')
      await pool.query('DELETE FROM oauth_states WHERE expires_at <= NOW()')
      await pool.query(
        `INSERT INTO oauth_states (state_hash, user_id, provider, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
        [hashState(state), request.userId, provider]
      )

      const authorizationUrl = createOAuthAuthorizationUrl(provider, {
        clientId: settings.clientId,
        callbackUrl: settings.callbackUrl,
        state,
      })

      response.json({ authorizationUrl })
    } catch (error) {
      response.status(503).json({
        error:
          error instanceof Error
            ? error.message
            : 'The provider is not configured on the API.',
      })
    }
  }
)

async function consumeOAuthState(state, provider) {
  const result = await pool.query(
    `DELETE FROM oauth_states
     WHERE state_hash = $1 AND provider = $2 AND expires_at > NOW()
     RETURNING user_id`,
    [hashState(state), provider]
  )

  return result.rows[0]?.user_id
}

async function exchangeOAuthCode(provider, code) {
  const settings = providerSettings(provider)

  if (provider === 'github') {
    const tokens = await requestJson('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        code,
        redirect_uri: settings.callbackUrl,
      }),
    })
    const profile = await requestJson('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${tokens.access_token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'ShadcnAdminIntegrations',
      },
    })

    if (!tokens.access_token || !profile.id) {
      throw new Error('GitHub did not return account details.')
    }

    return {
      displayName: profile.name || profile.login || 'GitHub account',
      externalId: String(profile.id),
      credentials: { accessToken: tokens.access_token, scope: tokens.scope },
    }
  }

  if (provider === 'google') {
    const tokens = await requestJson('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: settings.callbackUrl,
      }),
    })
    const profile = await requestJson(
      'https://openidconnect.googleapis.com/v1/userinfo',
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    )

    if (!tokens.access_token || !profile.sub) {
      throw new Error('Google did not return account details.')
    }

    return {
      displayName: profile.email || profile.name || 'Google account',
      externalId: String(profile.sub),
      credentials: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + (tokens.expires_in ?? 0) * 1000,
        scope: tokens.scope,
      },
    }
  }

  if (provider === 'gitlab') {
    const tokens = await requestJson('https://gitlab.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: settings.callbackUrl,
      }),
    })
    const profile = await requestJson('https://gitlab.com/api/v4/user', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })

    if (!tokens.access_token || !profile.id) {
      throw new Error('GitLab did not return account details.')
    }

    return {
      displayName: profile.name || profile.username || 'GitLab account',
      externalId: String(profile.id),
      credentials: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: tokens.expires_in
          ? Date.now() + tokens.expires_in * 1000
          : null,
        scope: tokens.scope,
      },
    }
  }

  throw new Error('This OAuth provider is not supported.')
}

app.get('/api/oauth/callback/:provider', async (request, response) => {
  const { provider } = request.params
  const state = typeof request.query.state === 'string' ? request.query.state : ''
  if (!oauthProviders.has(provider) || !state) {
    response.redirect(frontendResult(provider, 'error', 'invalid_state'))
    return
  }

  try {
    const userId = await consumeOAuthState(state, provider)
    if (!userId) {
      response.redirect(frontendResult(provider, 'error', 'invalid_state'))
      return
    }

    if (request.query.error || typeof request.query.code !== 'string') {
      response.redirect(frontendResult(provider, 'error', 'authorization_denied'))
      return
    }

    const connection = await exchangeOAuthCode(provider, request.query.code)
    await saveIntegration({ userId, provider, ...connection })
    response.redirect(frontendResult(provider, 'connected'))
  } catch {
    response.redirect(frontendResult(provider, 'error', 'connection_failed'))
  }
})

app.post(
  '/api/integrations/telegram',
  authenticatedUser(),
  async (request, response) => {
    const token =
      typeof request.body?.token === 'string' ? request.body.token.trim() : ''
    if (!token || token.length > 256) {
      response.status(400).json({ error: 'Enter a valid Telegram bot token.' })
      return
    }

    try {
      const profile = await requestJson(
        `https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`
      )
      if (!profile.ok || !profile.result?.id) {
        response.status(400).json({ error: 'Telegram could not verify this bot token.' })
        return
      }

      await saveIntegration({
        userId: request.userId,
        provider: 'telegram',
        displayName: profile.result.username
          ? `@${profile.result.username}`
          : profile.result.first_name || 'Telegram bot',
        externalId: String(profile.result.id),
        credentials: { botToken: token },
      })
      response.json({ provider: 'telegram', connected: true })
    } catch {
      response.status(502).json({ error: 'Telegram could not verify this bot token.' })
    }
  }
)

app.post(
  '/api/integrations/whatsapp/complete',
  authenticatedUser(),
  async (request, response) => {
    const { code, wabaId, phoneNumberId } = request.body ?? {}
    if (
      typeof code !== 'string' ||
      code.length > 4096 ||
      typeof wabaId !== 'string' ||
      !/^\d+$/.test(wabaId) ||
      typeof phoneNumberId !== 'string' ||
      !/^\d+$/.test(phoneNumberId)
    ) {
      response.status(400).json({
        error: 'WhatsApp signup did not return valid business account details.',
      })
      return
    }

    try {
      requireEnvironment(
        'META_APP_ID',
        'META_APP_SECRET',
        'META_GRAPH_API_VERSION'
      )
      if (!/^v\d+\.\d+$/.test(process.env.META_GRAPH_API_VERSION)) {
        throw new Error('META_GRAPH_API_VERSION must look like v27.0.')
      }
      const tokenUrl = new URL(
        `https://graph.facebook.com/${process.env.META_GRAPH_API_VERSION}/oauth/access_token`
      )
      tokenUrl.searchParams.set('client_id', process.env.META_APP_ID)
      tokenUrl.searchParams.set('client_secret', process.env.META_APP_SECRET)
      tokenUrl.searchParams.set('code', code)
      const tokens = await requestJson(tokenUrl, { method: 'GET' })

      if (!tokens.access_token) {
        throw new Error('Meta did not return an access token.')
      }

      await saveIntegration({
        userId: request.userId,
        provider: 'whatsapp',
        displayName: `WhatsApp Business · ${phoneNumberId}`,
        externalId: wabaId,
        credentials: {
          accessToken: tokens.access_token,
          expiresAt: tokens.expires_in
            ? Date.now() + tokens.expires_in * 1000
            : null,
        },
        metadata: { wabaId, phoneNumberId },
      })
      response.json({ provider: 'whatsapp', connected: true })
    } catch (error) {
      response.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'WhatsApp signup could not be completed.',
      })
    }
  }
)

app.delete(
  '/api/integrations/:provider',
  authenticatedUser(),
  async (request, response) => {
    const { provider } = request.params
    if (!supportedProviders.has(provider)) {
      response.status(404).json({ error: 'Integration not found.' })
      return
    }

    await pool.query(
      'DELETE FROM integrations WHERE user_id = $1 AND provider = $2',
      [request.userId, provider]
    )
    response.status(204).end()
  }
)

app.use((error, _request, response, _next) => {
  if (error?.type === 'entity.parse.failed') {
    response.status(400).json({ error: 'Request body must be valid JSON.' })
    return
  }

  response.status(500).json({ error: 'The integration API request failed.' })
})

async function start() {
  requireEnvironment(
    'DATABASE_URL',
    'TOKEN_ENCRYPTION_KEY',
    'CLERK_SECRET_KEY',
    'APP_ORIGIN',
    'API_PUBLIC_URL'
  )
  if (!apiOrigin || !publicApiOrigin) {
    throw new Error('APP_ORIGIN and API_PUBLIC_URL must be valid absolute URLs.')
  }
  const appUrl = new URL(apiOrigin)
  const publicApiUrl = new URL(publicApiOrigin)
  if (
    appUrl.origin !== apiOrigin ||
    publicApiUrl.origin !== publicApiOrigin ||
    (process.env.NODE_ENV === 'production' &&
      (appUrl.protocol !== 'https:' || publicApiUrl.protocol !== 'https:'))
  ) {
    throw new Error(
      'APP_ORIGIN and API_PUBLIC_URL must be HTTPS origins in production and origins without paths.'
    )
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS integrations (
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      display_name TEXT NOT NULL,
      external_id TEXT NOT NULL,
      credentials TEXT NOT NULL,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS oauth_states (
      state_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS oauth_states_expires_at_idx
      ON oauth_states (expires_at);
  `)

  const port = process.env.PORT ?? 8787
  const server = app.listen(port, () => {
    console.log(`Integration API listening on port ${port}`)
  })

  const close = () => {
    server.close(() => {
      pool.end().then(() => process.exit(0))
    })
  }
  process.on('SIGINT', close)
  process.on('SIGTERM', close)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((error) => {
    console.error(error instanceof Error ? error.message : 'API startup failed.')
    process.exitCode = 1
  })
}
