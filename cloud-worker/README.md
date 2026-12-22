# ProtoHub Cloud Worker (Cloudflare Workers + R2 + KV + Polar.sh)

Zero-fixed-cost serverless backend powering **ProtoHub Cloud Share**:
- **1-Click Hosted Share Links**: Upload self-contained HTML prototypes to Cloudflare R2 (`GET /s/:id`).
- **Password Protection & Watermark Removal (Pro)**: SHA-256 passcode gate + clean white-label delivery.
- **Stakeholder Comments → AI Prompt Loop**: Built-in floating feedback drawer on hosted prototypes; pull comments back into ProtoHub Studio as a ready-to-paste prompt for Cursor / Claude Code / Antigravity.
- **USD Subscription & Early Bird Licensing**: Native integration with **Polar.sh** (`POST /v1/customer-portal/license-keys/validate`) — Polar acts as Merchant of Record (handles global VAT/sales tax automatically).

---

## 3-Minute Deployment Guide

### 1. Create Cloudflare R2 Bucket & KV Namespace
```bash
cd cloud-worker
npm install
npx wrangler login
npx wrangler r2 bucket create protohub-shares
npx wrangler kv namespace create SHARES_META
```
Copy the returned KV namespace `id` into `wrangler.toml` (`REPLACE_WITH_KV_NAMESPACE_ID`).

### 2. Set Up Polar.sh Products & License Keys (USD Billing)
1. Create a free developer account on [Polar.sh](https://polar.sh) and connect your GitHub + payout account.
2. Create two products:
   - **ProtoHub Pro (Monthly)** — `$15 / month`
   - **ProtoHub Pro Early Bird (Lifetime)** — `$49 one-time` (limited launch deal)
3. Attach the **License Keys** benefit to both products (prefix e.g. `PROTO-`).
4. Copy your **Organization ID** and **Checkout URL** into `wrangler.toml`:
   ```toml
   POLAR_ORGANIZATION_ID = "your-real-polar-org-id"
   PRO_CHECKOUT_URL = "https://polar.sh/your-handle/protohub-pro"
   ```

### 3. Deploy to Cloudflare Edge
```bash
npm run deploy
```
Cloudflare outputs your live endpoint, e.g.:
`https://protohub-cloud.<your-subdomain>.workers.dev`

Paste that URL into **ProtoHub Studio → Share ▾ → Cloud Share (PRO)** and click **Upload & Generate Link**!
