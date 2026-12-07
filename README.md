# FoodHub

FoodHub is a React/Vite ordering and restaurant operations app. Cloudflare Workers serves the built website; Supabase Edge Functions, Postgres, and private Storage handle the app backend. Customer ordering/history, merchant order management, rider delivery, billing, menu, store settings, restaurant and user administration, rider invitations, and payment review use APIs when demo mode is disabled. Administrative reports and some system settings remain demonstration-only.

## Run the interface locally

```powershell
npm install
npm run dev
```

In development, demo sign-in is enabled by default:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@foodhub.com` | `admin123` |
| Merchant | `merchant@foodhub.com` | `merchant123` |
| Rider | `rider@foodhub.com` | `rider123` |
| Customer | `customer@foodhub.com` | `customer123` |

Set `VITE_FOODHUB_DEMO_MODE=false` to disable the demo sign-in in a local development session. Production builds always use the Supabase Edge Function authentication endpoint and never include demo accounts.

```powershell
$env:VITE_FOODHUB_DEMO_MODE = "false"
npm run dev
```

Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key to test the production API locally. The key is designed for browser use; never put the Supabase secret key or database password in a `VITE_` variable. The app sends API requests to the Supabase function at the configured project URL.

To walk through ordering, delivery, and fee accrual, use separate browser profiles for the customer, merchant, and rider accounts. Place a cash-on-delivery order as the customer, accept it and mark it ready as the merchant, assign the seeded rider under **Delivery & Riders**, then accept, pick up, and deliver it from the rider portal. Confirm completion from the merchant order screen; the local fixture records the 1% fee in D1. The customer and merchant screens refresh status periodically.

## Production architecture and deployment

`worker/static.js` is the only Cloudflare Worker entry point. It returns built static assets and security headers. It has no database binding, API routes, or database secrets. The Supabase Edge Function source is in `supabase/functions/foodhub-api/`; it connects to Postgres using Supabase's injected `SUPABASE_DB_URL` and serves the app API. The database schema is in `supabase/migrations/202612050001_foodhub_schema.sql`. The private bucket is `foodhub-private-uploads`.

The function uses opaque session tokens (only token hashes are stored), PBKDF2 password hashes, same-origin mutation checks, login throttling, tenant-scoped APIs, and private signed storage links. Browser session tokens stay in `sessionStorage` for the current tab. The Storage key is read only inside the Edge Function from Supabase's injected secret-key map; it must never be added to frontend configuration or committed. Keep the browser publishable key in `.env.local` as `VITE_SUPABASE_PUBLISHABLE_KEY` for local builds. Configure `APP_ORIGIN` as `https://foodhub-app.smartfoodbusiness26.workers.dev` in Supabase Function Secrets if the public hostname changes. Supabase's Data API is disabled, so browser database access is closed; `202612050002_enable_foodhub_rls.sql` explicitly enables RLS on the SQL-created tables as defense in depth. The Edge Function uses the server database connection and enforces user and tenant permissions in its API routes. If the Data API is ever turned on later, it will also need carefully designed RLS policies and grants.

The daily billing scheduler from the previous Cloudflare Worker has not yet been moved. Until a Supabase scheduled job is configured, administrators can run billing from the app's `POST /api/admin/billing/run` endpoint, but automatic monthly invoice generation and overdue suspension are not active. Do not treat billing as production-ready until that scheduler is restored.

Build and deploy the site to Cloudflare with:

```powershell
npm run build
npx wrangler deploy
```

The Supabase function can be deployed through the Supabase Dashboard by uploading the prepared `deployment/foodhub-api-dashboard.zip` in **Edge Functions → Deploy a new function → Via Editor**. Set its name to `foodhub-api`, disable gateway JWT verification (the app uses its own opaque sessions), and deploy. The project configuration also sets `verify_jwt = false` for CLI deployments.

The D1 database and old Worker implementation are no longer part of the live architecture. The old migration files remain in `worker/migrations` as conversion history; use the Supabase Postgres migration for production. The initial administrator must be inserted into Supabase Postgres, not D1, before production sign-in.

## Remaining work before taking real orders

- Add invitation revocation and link delivery/tracking. Administrators can renew pending merchant and rider setup links, and can issue one-time merchant password reset links; all links still require secure out-of-band delivery.
- Administrators can view invoices and apply audited adjustments to eligible invoices. The merchant billing page surfaces suspended storefront and subscription states.
- Add email delivery or a self-service password recovery request path, and decide how GCash destination changes and account recovery are operationally approved.
- Move the billing scheduler to Supabase Cron and configure monitoring, backup/restore, and domain review.
- Recreate the initial administrator in Supabase Postgres and complete sign-in, ordering, merchant, rider, and payment review flows before launch.
- Run the API and browser-flow verification against a staging deployment before launch.

Until the remaining workflows are implemented and reviewed, do not launch publicly or collect real customer data. A receipt image is never proof of payment; verify the actual GCash transaction independently.
