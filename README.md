# FoodHub

FoodHub is a React/Vite ordering and restaurant operations app with a Cloudflare Workers + D1 backend. Customer ordering/history, merchant order management, rider delivery, billing, menu, store settings, rider invitations, and payment review use tenant-scoped APIs when demo mode is disabled. Some administrative onboarding and reporting flows remain demonstration-only.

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

Set `VITE_FOODHUB_DEMO_MODE=false` to disable the demo sign-in in a local development session. Production builds always use the Worker authentication endpoint and never include demo accounts.

To work against the Worker locally, apply the migrations and start Wrangler in one terminal, then run Vite in another:

```powershell
npx wrangler d1 migrations apply foodhub-production --local
npx wrangler d1 execute foodhub-production --local --file worker/seed-local.sql
npm run build
npx wrangler dev
```

```powershell
$env:VITE_FOODHUB_DEMO_MODE = "false"
npm run dev
```

Vite proxies `/api` to the local Worker on port 8787. The local-only seed creates the Hungry Fork store and four demo users; never apply it to a remote database. It uses the same demo emails and passwords listed above.

To walk through ordering, delivery, and fee accrual, use separate browser profiles for the customer, merchant, and rider accounts. Place a cash-on-delivery order as the customer, accept it and mark it ready as the merchant, assign the seeded rider under **Delivery & Riders**, then accept, pick up, and deliver it from the rider portal. Confirm completion from the merchant order screen; the local fixture records the 1% fee in D1. The customer and merchant screens refresh status periodically.

## Cloudflare deployment foundation

`worker/index.js` provides health, authentication, one-time rider invitations, public menu and menu-image delivery, customer order creation/history, merchant menu and store settings, merchant order/rider management, and rider delivery updates. Mutating API requests enforce same-origin checks; login failures are rate-limited in D1. Sessions use random opaque tokens; only SHA-256 token hashes are stored in D1. Password hashes use PBKDF2-HMAC-SHA-256. The UI uses secure, same-site, HTTP-only cookies. Order creation verifies current menu prices and availability in D1, calculates totals in integer centavos, scopes customer/merchant/rider queries, and uses idempotency keys to prevent duplicate submissions. Delivery and completion status changes are audited. The order-completion trigger inserts the 1% fee and billing/platform audit records atomically with the merchant completion update; it requires a delivered assignment and an active billing period.

The `worker/migrations` directory contains the consolidated D1 core and billing schemas, session/order idempotency migrations, the completion-fee trigger, the locked billing-scheduler identity, payment support, archived menu items, login throttling, and rider invitations. The Worker runs a scheduled billing cycle job at 00:05 Asia/Manila, with an authenticated administrator endpoint at `POST /api/admin/billing/run` for manual processing. Cycle dates use the subscription activation day, clamped to each month's last day; service periods use an exclusive end date. Invoices are issued in advance on activation anniversaries, combine the next month's subscription charge with accrued fees from the period just closed, and apply the configured five-calendar-day grace period. The merchant billing page reads invoices from D1 outside demo mode, accepts exact invoice payments with private R2 receipt uploads, and shows review status. Administrators configure the GCash destination in **System Settings** and can inspect submissions in **Payment Verification**; approval requires an explicit confirmation that the actual GCash transaction was independently checked. Merchant menu and store settings are tenant-scoped; menu images and payment receipts are validated and stored in private R2. `worker/seed-local.sql` is fixture data for local development only; its broad open billing period is not a production billing cycle. Set `VITE_FOODHUB_STORE_SLUG` to the active tenant slug when building the storefront; the default is `the-hungry-fork`. The source-of-truth architecture notes remain in `../foodhub_complete_package/foodhub_foundation_v1/ARCHITECTURE.md`.

To deploy, create a Cloudflare D1 database and private R2 bucket, replace `database_id` in `wrangler.toml`, configure `APP_ORIGIN` for the canonical app origin, then run from this directory:

```powershell
npx wrangler d1 migrations apply foodhub-production --remote
npm run build
npx wrangler deploy
```

Before creating production accounts, generate a PBKDF2 password hash outside the browser and insert the user and role membership into D1. Never store a plaintext password or use the demo credentials in production. Configure Cloudflare account access and review the database backup and restore process before launch.

## Remaining work before taking real orders

- Finish administrator restaurant onboarding and merchant account invitations; existing restaurant and user administration pages still include demo workflows. Rider invitations currently create a one-time link for the merchant to deliver to the rider out of band.
- Add audited billing adjustments and expose the suspension/reactivation state more clearly across the merchant portal.
- Add merchant password reset and invitation flows, and decide how GCash destination changes and account recovery are operationally approved.
- Complete operational setup: production secrets and origin allowlist, D1 backup/restore, monitoring and alerting, domain and cookie review, and migration recovery rehearsal.
- Run the API and browser-flow test plan against local D1 and a staging deployment before launch.

Until the remaining workflows are implemented and reviewed, do not launch publicly or collect real customer data. A receipt image is never proof of payment; verify the actual GCash transaction independently.
