# SonixFlow (Phase 1)
## Run
1. Create a Supabase project and run the files in supabase/migrations in order (skip 001 if already applied) in its SQL editor.
2. `cp .env.example .env.local` and fill it in.
3. `npm install && npm run dev`
4. In Flutterwave (test mode), set the webhook URL to /api/webhooks/flutterwave and set a secret hash equal to FLW_SECRET_HASH.

Checks: `npm test`, `npm run typecheck`, `npm run build`. Deploy: import into Vercel and set the same variables.

## API
POST /api/checkout {releaseId, packageId} returns {url}. Signed-in users, same origin.

## Done
Accounts, artist profiles, single upload, Flutterwave checkout, monthly plans (manual renewal), discounts, release credits, job queueing.

Credit expiry: `update app_settings set value=30 where key='credit_extra_days';` keeps credits 30 days past the period.

## Not built yet
Automatic renewal, upgrades and downgrades mid-period, refunds of flagged payments (see payment_flags), password reset, EPs and albums, AI studio, queue worker, partner integration, refunds, royalties, payouts, admin dashboard, rate limiting, full design, end-to-end tests.

## Distribution queue
Set CRON_SECRET. vercel.json runs GET /api/cron/queue every 10 minutes; locally: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/queue`.
Without a partner, paid releases are checked and marked `ready`. To connect one, implement DistributionAdapter and return it from partner() in lib/distribution.ts.
Still needed: partner status webhooks, store links, admin requeue of `action_required` jobs.

## Administration
Open /dashboard/admin. Make your first administrator in the Supabase SQL editor:
`update profiles set role='super_admin' where id=(select id from auth.users where email='you@example.com');`
"Mark resolved" only records that you dealt with it. Send the refund in Flutterwave first.

## Email links
In Supabase, Authentication > URL Configuration, set the Site URL to APP_URL and allow APP_URL/auth/confirm** as a redirect. Links must be opened in the browser that requested them.
