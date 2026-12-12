# Shadcn Admin - Free Tailwind CSS & React Admin Dashboard Website Template

#### Preview

- [Demo](https://themewagon.github.io/shadcn-admin/)

#### Download

- [Download from ThemeWagon](https://themewagon.com/themes/shadcn-admin/)

## Getting Started

1. Clone Repository

```
git clone https://github.com/themewagon/shadcn-admin.git
```

2. Install Dependencies

```
npm i
```

3. Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

## Google sign-in

The `/sign-in` page uses the existing Clerk integration. To enable Google sign-in:

1. Copy `.env.example` to `.env` and set `VITE_CLERK_PUBLISHABLE_KEY` to the
   Publishable Key from your Clerk application.
2. In the Clerk Dashboard, enable Google under social connections. If using
   custom Google OAuth credentials, add the Client ID and Client Secret in
   Clerk and register the redirect URI shown by Clerk in Google Cloud Console.
3. Restart the development server.

Do not commit `.env` or share the Google Client Secret. The Publishable Key is
public configuration; the Google Client Secret must remain private.

## Real app integrations

The Apps page connects GitHub, GitLab, Google, Telegram, and WhatsApp through a
separate API service. The API verifies Clerk session tokens, associates
connections with the Clerk user ID, and encrypts provider tokens before saving
them to PostgreSQL. Do not put server secrets in frontend variables beginning
with `VITE_`.

### Local development

1. Copy `.env.example` to `.env`. Set the Clerk publishable and secret keys, a
   PostgreSQL connection string, and a 32-byte `TOKEN_ENCRYPTION_KEY`. Generate
   an encryption key with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

2. In one terminal run `npm run dev:api`; in another run `npm run dev`. Vite
   proxies `/api` requests to the local API on port `8787`.
3. Configure provider credentials as needed below. Providers without
   credentials will return an explicit configuration error when selected.

### Render deployment

1. In Render, create a PostgreSQL database and copy its **internal** connection
   string into `DATABASE_URL` on the API service. Choose a database plan
   appropriate for your data-retention needs; the API blueprint intentionally
   does not create a database or incur a database charge automatically.
2. Create a Blueprint from this repository using `render.yaml`. Set the API
   service variables `APP_ORIGIN` (the existing static-site URL),
   `API_PUBLIC_URL` (the new API service URL), `CLERK_SECRET_KEY`, and
   `TOKEN_ENCRYPTION_KEY`. Use the same Clerk application as the frontend.
3. Generate `TOKEN_ENCRYPTION_KEY` as shown above and store it securely. Losing
   or changing it makes previously stored provider credentials unreadable.
4. On the existing Render Static Site, set `VITE_INTEGRATIONS_API_URL` to the
   API service URL and set the Clerk and Meta `VITE_` variables listed in
   `.env.example`. Redeploy the static site after changing build-time variables.
5. Add each OAuth callback URL below to the matching provider application:

   - `https://<api-host>/api/oauth/callback/github`
   - `https://<api-host>/api/oauth/callback/gitlab`
   - `https://<api-host>/api/oauth/callback/google`

### Provider setup and access

- **GitHub:** set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. The flow asks
  for public account identity only; it does not request repository access.
- **GitLab:** set `GITLAB_CLIENT_ID` and `GITLAB_CLIENT_SECRET`. The flow
  requests only `read_user` to identify the account.
- **Google/Gmail:** set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The
  connection requests only `openid email profile`; it does not read or send
  Gmail messages.
- **Telegram:** create a bot with BotFather and enter its bot token in the
  connection dialog. The API verifies it with `getMe`; the token is encrypted
  before persistence.
- **WhatsApp:** configure Meta Embedded Signup, set `META_APP_ID`,
  `META_APP_SECRET`, and `META_GRAPH_API_VERSION` on the API, and set the
  matching `VITE_META_APP_ID`, `VITE_META_CONFIG_ID`, and
  `VITE_META_GRAPH_API_VERSION` on the frontend. Use a Meta Embedded Signup v4
  configuration for WhatsApp Cloud API and request only the required
  `whatsapp_business_management` and `whatsapp_business_messaging` permissions.
  Add the HTTPS frontend domain to Meta's allowed domains and valid OAuth
  redirect URIs. Meta requires eligible Tech Provider/Solution Partner setup
  for customer onboarding. This adds account connection only; message sending,
  receiving, and webhooks are not implemented yet.

The API uses the exact `APP_ORIGIN` for browser CORS. Keep OAuth client secrets,
the Clerk secret key, database URL, Telegram bot tokens, and encryption key on
the API service only.

## Author

```
Design and code is completely written by Sat Naing and development team.
```

## License

- Design and Code is Copyright &copy; <a href="https://github.com/satnaing" target="_blank">Sat Naing</a>
- Licensed cover under [MIT]
- Distributed by <a href="https://themewagon.com" target="_blank">ThemeWagon</a>
