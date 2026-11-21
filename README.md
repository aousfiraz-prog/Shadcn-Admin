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

## Author 
```
Design and code is completely written by Sat Naing and development team. 
```

## License

 - Design and Code is Copyright &copy; <a href="https://github.com/satnaing" target="_blank">Sat Naing</a>
 - Licensed cover under [MIT]
 - Distributed by <a href="https://themewagon.com" target="_blank">ThemeWagon</a>