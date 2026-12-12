export const oauthProviders = new Set(['github', 'gitlab', 'google'])

const authorizationEndpoints = {
  github: 'https://github.com/login/oauth/authorize',
  gitlab: 'https://gitlab.com/oauth/authorize',
  google: 'https://accounts.google.com/o/oauth2/v2/auth',
}

export function createOAuthAuthorizationUrl(
  provider,
  { clientId, callbackUrl, state }
) {
  const endpoint = authorizationEndpoints[provider]
  if (!endpoint) {
    throw new Error('This OAuth provider is not supported.')
  }

  const url = new URL(endpoint)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', callbackUrl)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('state', state)

  if (provider === 'gitlab') {
    url.searchParams.set('scope', 'read_user')
  } else if (provider === 'google') {
    url.searchParams.set('scope', 'openid email profile')
    url.searchParams.set('access_type', 'offline')
    url.searchParams.set('prompt', 'consent')
  }

  return url.toString()
}
