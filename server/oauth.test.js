import assert from 'node:assert/strict'
import test from 'node:test'
import { createOAuthAuthorizationUrl, oauthProviders } from './oauth.js'

const oauthSettings = {
  clientId: 'client-id',
  callbackUrl: 'https://api.example.com/api/oauth/callback/gitlab',
  state: 'one-time-state',
}

test('GitLab authorization requests only the read_user scope', () => {
  const url = new URL(
    createOAuthAuthorizationUrl('gitlab', oauthSettings)
  )

  assert.equal(url.origin, 'https://gitlab.com')
  assert.equal(url.pathname, '/oauth/authorize')
  assert.equal(url.searchParams.get('scope'), 'read_user')
  assert.equal(url.searchParams.get('state'), oauthSettings.state)
  assert.equal(url.searchParams.get('redirect_uri'), oauthSettings.callbackUrl)
})

test('Google connection does not request Gmail mailbox access', () => {
  const url = new URL(createOAuthAuthorizationUrl('google', oauthSettings))

  assert.equal(url.searchParams.get('scope'), 'openid email profile')
  assert.equal(oauthProviders.has('zoom'), false)
})

test('unsupported OAuth providers cannot create authorization URLs', () => {
  assert.throws(
    () => createOAuthAuthorizationUrl('zoom', oauthSettings),
    /not supported/
  )
})
