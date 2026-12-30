# Vercel Environment Variables

Add these in Vercel: Project → Settings → Environment Variables (Production + Preview).
Copy values from `.env.local` (never commit that file).

| Name | Value from .env.local | Sensitive |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | the apiKey | no |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | the authDomain | no |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `jo-studio-2026` | no |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | the storageBucket | no |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | the messagingSenderId | no |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | the appId | no |
| `FIREBASE_PROJECT_ID` | `jo-studio-2026` | no |
| `FIREBASE_CLIENT_EMAIL` | the `client_email` from `jo-service-account.json` | no |
| `FIREBASE_PRIVATE_KEY` | the `private_key` from `jo-service-account.json` (paste **with** the `-----BEGIN PRIVATE KEY-----\n...` newlines) | **YES** |
| `NEXT_PUBLIC_ADMIN_EMAIL` | `cherinetyeamlak2@gmail.com` | no |
| `ADMIN_USERNAME` | back-office sign-in username (default `admin`) | no |
| `ADMIN_PASSWORD` | back-office sign-in password (default `jostudio` — change it in prod) | **YES** |
| `ADMIN_SESSION_SECRET` | optional random string that signs the admin session cookie | **YES** |
| `NEXT_PUBLIC_ADMIN_HOST` | e.g. `admin.yourdomain.com` (optional — leave empty to keep the admin at `/admin`) | no |
| `NEXT_PUBLIC_SITE_URL` | live storefront URL, e.g. `https://yourdomain.com` (used for the admin's Storefront link) | no |

Do NOT add: `FIREBASE_USE_EMULATORS` / `NEXT_PUBLIC_USE_EMULATORS` (must be absent/false in prod).

After first deploy: Vercel Dashboard → your project → Settings → Domains → add
the storefront domain **and** the admin subdomain (e.g. `admin.yourdomain.com`).
Both point to the same project; `src/middleware.ts` splits them.
Then add both domains under Firebase Console → Authentication → Settings →
Authorized domains.

Back office: open `https://admin.yourdomain.com`. The storefront has no `/admin`
anymore — old `/admin` links redirect to the subdomain.

## Two Vercel projects (admin on its own link)

If you want the admin on a separate Vercel URL instead of a subdomain, create a
second Vercel project from the same GitHub repo (`ycb-bit/jo`). Both projects
run the same code; `src/middleware.ts` splits them by host.

1. Vercel dashboard -> Add New -> Project -> import `ycb-bit/jo`. Name it
   `jo-studio-admin` (its URL will be `https://jo-studio-admin.vercel.app`).
2. In **both** projects set `NEXT_PUBLIC_ADMIN_HOST=jo-studio-admin.vercel.app`
   (use your real admin URL). The store project redirects `/admin` to it; the
   admin project serves the back office at its root.
3. In the **admin** project also set `NEXT_PUBLIC_SITE_URL` to the store URL
   (e.g. `https://jo-studio.vercel.app`) so its "Storefront" link is correct.
4. Push env vars to each project: in a clone linked to that project
   (`.vercel/project.json`), run `node scripts/vercel-env.js`. It reads
   `.env.local` + `jo-service-account.json`.
5. Add both URLs to Firebase Console -> Authentication -> Authorized domains.

Note: `NEXT_PUBLIC_ADMIN_HOST` is inlined at build time, so redeploy after
changing it. On the admin project, `NEXT_PUBLIC_SITE_URL` is required (the
storefront host is not a subdomain of the admin host).
