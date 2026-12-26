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
