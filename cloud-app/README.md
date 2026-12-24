# ProtoHub Cloud SaaS (`Next.js + Supabase + Gumroad Webhook`)

Production-grade SaaS upgrade for `cloud-worker`, providing:

- **Supabase Auth (Email/Password + Magic Link)** with Next.js SSR session middleware
- **Postgres + Row Level Security (RLS)** isolating `profiles`, `shares`, and `comments` per tenant
- **Billing Column Protection Trigger** (`protect_profile_billing_columns`) preventing browser clients from self-upgrading `plan`
- **Private Supabase Storage (`protohub-shares`)** serving hosted HTML prototypes behind `/s/[id]` with SHA-256 passcodes & expiration checks
- **Automated Gumroad Ping Webhook (`/api/webhooks/gumroad`)** with idempotency log (`webhook_events`), auto-upgrade/downgrade on sale/cancel/refund, and `pending_entitlements` support for users who pay before signing up
- **100% Backward Compatible with ProtoHub Studio**: paste your Vercel URL + Personal API Token (`ph_...`) or Gumroad License Key into **ProtoHub Studio → Share → Cloud Share**

---

## 1. Set Up Supabase (3 Minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the full contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql), and click **Run**.
   - Creates tables: `profiles`, `pending_entitlements`, `shares`, `comments`, `webhook_events`
   - Enables RLS policies & triggers (`on_auth_user_created`, `protect_profile_billing_columns`)
   - Creates private Storage bucket: `protohub-shares`
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to `https://your-app.vercel.app` (or `http://localhost:3000` for local dev)
   - Add Redirect URL: `https://your-app.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback`)
4. Copy **Project URL**, **anon public key**, and **service_role secret key** from **Project Settings → API**.

---

## 2. Local Development

```bash
cd protohub/cloud-app
cp .env.example .env.local
# Fill in your Supabase keys and a random GUMROAD_WEBHOOK_SECRET
npm install
npm run dev
```

Visit `http://localhost:3000`.

---

## 3. Configure Gumroad Ping Webhook (Automated Subscriptions)

1. Deploy `protohub/cloud-app` to **Vercel** (Root Directory: `cloud-app`) and add all variables from `.env.example` into Vercel Environment Variables.
2. In **Gumroad → Settings → Advanced → Ping**, set Ping URL to:
   ```text
   https://your-app.vercel.app/api/webhooks/gumroad?token=YOUR_GUMROAD_WEBHOOK_SECRET
   ```
3. When a customer buys Monthly Pro or Early Bird Lifetime:
   - Existing users are immediately upgraded (`plan = 'pro'`, `subscription_status = 'active' | 'lifetime'`).
   - New buyers who haven't signed up yet are saved in `pending_entitlements` and auto-upgraded the moment they register with the same email.
   - Cancellations, ended subscriptions, refunds, and disputes automatically downgrade the user back to `free`.

### Quick Local Webhook Test (`curl`)

```bash
curl -X POST "http://localhost:3000/api/webhooks/gumroad?token=change-me-to-a-long-random-secret" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "sale_id=test_sale_001&product_id=mvwnYquQ_XmEmsD-_YNlXw==&email=you@example.com&license_key=TEST-KEY-123&recurrence=monthly"
```

---

## 4. Connect ProtoHub Studio

1. Sign in at `https://your-app.vercel.app/dashboard`.
2. Copy **Cloud Endpoint URL** (`https://your-app.vercel.app`) and your **Personal API Token** (`ph_...`).
3. Open **ProtoHub Studio → Share → Cloud Share**, paste both fields, and click **Verify**. All future Studio uploads will appear in your SaaS Dashboard with view counts and comment management.
