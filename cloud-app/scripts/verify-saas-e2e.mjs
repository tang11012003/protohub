/**
 * End-to-End SaaS Lifecycle Verification Script for ProtoHub Cloud
 *
 * Boots:
 *   1. A lightweight local Supabase-compatible HTTP server (PostgREST + Storage)
 *   2. The REAL production Next.js server (`next start`)
 *
 * Then executes the full 11-step SaaS flow:
 *   Free gate (403) -> Webhook auth (401) -> Gumroad Sale upgrade -> Idempotency
 *   -> Studio Token verify -> Pro upload w/ password -> Password gate (401/200)
 *   -> Stakeholder comment loop -> Gumroad Cancellation downgrade -> Re-verify (400)
 */

import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, '..');
const MOCK_PORT = 54329;
const NEXT_PORT = 3456;
const WEBHOOK_SECRET = 'demo_webhook_secret_2026';

// In-memory Supabase tables & Storage bucket
const db = {
  profiles: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'alex@protohub.dev',
      display_name: 'Alex PM',
      plan: 'free',
      subscription_status: 'inactive',
      gumroad_subscriber_id: null,
      gumroad_license_key: null,
      gumroad_product_id: null,
      api_token: 'ph_demo_token_alex_123456',
      plan_expires_at: null,
    },
  ],
  pending_entitlements: [],
  shares: [],
  comments: [],
  webhook_events: [],
};
const storage = new Map();

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function matchFilters(row, searchParams) {
  for (const [key, rawVal] of searchParams.entries()) {
    if (key === 'select' || key === 'order' || key === 'on_conflict') continue;
    if (rawVal.startsWith('eq.')) {
      const target = rawVal.slice(3);
      if (String(row[key] ?? '') !== target) return false;
    } else if (rawVal.startsWith('ilike.')) {
      const target = rawVal.slice(6).toLowerCase();
      if (String(row[key] ?? '').toLowerCase() !== target) return false;
    }
  }
  return true;
}

function startMockSupabase() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, `http://127.0.0.1:${MOCK_PORT}`);
      const { pathname, searchParams } = url;
      const buf = await readBody(req);

      // 1. Storage API (/storage/v1/object/<bucket>/<path>)
      if (pathname.startsWith('/storage/v1/object/')) {
        const key = pathname.replace('/storage/v1/object/', '');
        if (req.method === 'POST' || req.method === 'PUT') {
          storage.set(key, buf.toString('utf8'));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ Key: key }));
          return;
        }
        if (req.method === 'GET') {
          if (!storage.has(key)) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Object not found' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(storage.get(key));
          return;
        }
      }

      // 2. RPC (/rest/v1/rpc/increment_share_views)
      if (pathname === '/rest/v1/rpc/increment_share_views') {
        const body = JSON.parse(buf.toString('utf8') || '{}');
        const share = db.shares.find((s) => s.id === body.p_share_id);
        if (share) share.view_count = (share.view_count || 0) + 1;
        res.writeHead(204);
        res.end();
        return;
      }

      // 3. PostgREST Table API (/rest/v1/<table>)
      if (pathname.startsWith('/rest/v1/')) {
        const table = pathname.replace('/rest/v1/', '');
        const rows = db[table];
        if (!rows) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: `Unknown table ${table}` }));
          return;
        }

        const accept = req.headers.accept || '';
        const wantsObject = accept.includes('application/vnd.pgrst.object+json');

        if (req.method === 'GET') {
          const matched = rows.filter((r) => matchFilters(r, searchParams));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(wantsObject ? (matched[0] || null) : matched));
          return;
        }

        if (req.method === 'POST') {
          const payload = JSON.parse(buf.toString('utf8') || '{}');
          const items = Array.isArray(payload) ? payload : [payload];
          const inserted = [];
          for (const item of items) {
            if (table === 'webhook_events' && rows.some((r) => r.event_id === item.event_id)) {
              res.writeHead(409, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ code: '23505', message: 'duplicate key value violates unique constraint' }));
              return;
            }
            const record = {
              id: item.id || `${table.slice(0, 3)}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              created_at: item.created_at || new Date().toISOString(),
              resolved: item.resolved ?? false,
              view_count: item.view_count ?? 0,
              ...item,
            };
            rows.push(record);
            inserted.push(record);
          }
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(wantsObject ? inserted[0] : inserted));
          return;
        }

        if (req.method === 'PATCH') {
          const patch = JSON.parse(buf.toString('utf8') || '{}');
          const updated = [];
          for (const row of rows) {
            if (matchFilters(row, searchParams)) {
              Object.assign(row, patch);
              updated.push(row);
            }
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(wantsObject ? (updated[0] || null) : updated));
          return;
        }
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Unhandled mock route: ${req.method} ${pathname}` }));
    });

    server.listen(MOCK_PORT, '127.0.0.1', () => resolve(server));
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const mockServer = await startMockSupabase();
  const nextBin = path.join(APP_DIR, 'node_modules', 'next', 'dist', 'bin', 'next');
  const nextProc = spawn(process.execPath, [nextBin, 'start', '-p', String(NEXT_PORT), '-H', '127.0.0.1'], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'mock-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'mock-service-role-key',
      SUPABASE_STORAGE_BUCKET: 'protohub-shares',
      GUMROAD_PRODUCT_IDS: 'mvwnYquQ_XmEmsD-_YNlXw==,HicN5gclX_LZBDdojlN_3w==',
      GUMROAD_WEBHOOK_SECRET: WEBHOOK_SECRET,
      FREE_TTL_DAYS: '7',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const base = `http://127.0.0.1:${NEXT_PORT}`;

  try {
    await waitForServer(`${base}/api/health`);
    console.log('\n=== ProtoHub Cloud SaaS — Full E2E Verification ===\n');

    // 1. Health Check
    const r1 = await fetch(`${base}/api/health`);
    const d1 = await r1.json();
    assert(r1.status === 200 && d1.ok === true, 'Health check failed');
    console.log('1. [PASS] GET /api/health ->', JSON.stringify(d1));

    // 2. Free user tries Pro-gated feature (password) -> 403
    const r2 = await fetch(`${base}/api/shares`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-ProtoHub-License': 'ph_demo_token_alex_123456',
      },
      body: JSON.stringify({
        title: 'Billing Spec',
        html: '<html><body><h1>Billing Prototype</h1></body></html>',
        password: 'secret',
      }),
    });
    const d2 = await r2.json();
    assert(r2.status === 403 && d2.upgradeRequired === true, 'Free user should be blocked from password gate');
    console.log('2. [PASS] Free user Pro-gate blocked (403) ->', d2.error);

    // 3. Gumroad Webhook rejects wrong secret -> 401
    const r3 = await fetch(`${base}/api/webhooks/gumroad?token=wrong_secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'email=alex@protohub.dev',
    });
    assert(r3.status === 401, 'Webhook must reject invalid secret');
    console.log('3. [PASS] Gumroad Webhook rejects invalid secret (401)');

    // 4. Gumroad Sale Webhook -> Auto-upgrades user to Pro
    const saleBody = new URLSearchParams({
      sale_id: 'gumroad_sale_999',
      product_id: 'mvwnYquQ_XmEmsD-_YNlXw==',
      email: 'alex@protohub.dev',
      license_key: 'GUM-PRO-XYZ-999',
      subscription_id: 'sub_abc_001',
      recurrence: 'monthly',
    }).toString();

    const r4 = await fetch(`${base}/api/webhooks/gumroad?token=${WEBHOOK_SECRET}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: saleBody,
    });
    const d4 = await r4.json();
    assert(r4.status === 200 && d4.plan === 'pro' && d4.status === 'active', 'Webhook upgrade failed');
    console.log('4. [PASS] Gumroad Sale Webhook auto-upgraded user ->', JSON.stringify(d4));

    // 5. Webhook Idempotency: replaying the same sale_id is ignored safely
    const r5 = await fetch(`${base}/api/webhooks/gumroad?token=${WEBHOOK_SECRET}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: saleBody,
    });
    const d5 = await r5.json();
    assert(r5.status === 200 && d5.duplicate === true, 'Webhook idempotency check failed');
    console.log('5. [PASS] Duplicate Webhook ignored idempotently ->', JSON.stringify(d5));

    // 6. Studio License Verify with Personal API Token -> 200 Pro Active
    const r6 = await fetch(`${base}/api/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey: 'ph_demo_token_alex_123456' }),
    });
    const d6 = await r6.json();
    assert(r6.status === 200 && d6.valid === true && d6.plan === 'pro', 'Studio token verify failed');
    console.log('6. [PASS] Studio API Token verified as Pro ->', JSON.stringify(d6));

    // 7. Pro user uploads prototype WITH password & watermark removed -> 200
    const r7 = await fetch(`${base}/api/shares`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-ProtoHub-License': 'ph_demo_token_alex_123456',
      },
      body: JSON.stringify({
        title: 'SaaS Billing v2',
        html: '<!DOCTYPE html><html><body><h1>SaaS Billing v2 Prototype</h1></body></html>',
        password: 'vip123',
        removeWatermark: true,
      }),
    });
    const d7 = await r7.json();
    assert(r7.status === 200 && d7.ok && d7.passwordProtected && d7.expiresAt === null, 'Pro upload failed');
    console.log('7. [PASS] Pro Upload (permanent + password + no watermark) ->', d7.shareUrl);

    // 8. Hosted Prototype Password Gate (missing -> gate, wrong -> 401, right -> prototype + comment widget)
    const r8a = await fetch(`${base}/s/${d7.id}`);
    const html8a = await r8a.text();
    assert(r8a.status === 200 && html8a.includes('Unlock Prototype'), 'Password gate missing');

    const r8b = await fetch(`${base}/s/${d7.id}?pass=wrong`);
    assert(r8b.status === 401, 'Wrong password should return 401');

    const r8c = await fetch(`${base}/s/${d7.id}?pass=vip123`);
    const html8c = await r8c.text();
    assert(
      r8c.status === 200 &&
        html8c.includes('SaaS Billing v2 Prototype') &&
        html8c.includes('Stakeholder Feedback') &&
        !html8c.includes('Free 7-day preview'),
      'Unlocked Pro prototype content mismatch'
    );
    console.log('8. [PASS] Password Gate verified (gate=200, wrong=401, unlocked=200 + Feedback Drawer, no watermark)');

    // 9. Stakeholder Comment POST & GET
    const r9a = await fetch(`${base}/api/shares/${d7.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author: 'Sarah - Eng', body: 'Add proration edge case when downgrading mid-cycle.' }),
    });
    assert(r9a.status === 201, 'Comment POST failed');

    const r9b = await fetch(`${base}/api/shares/${d7.id}/comments`);
    const d9b = await r9b.json();
    assert(d9b.comments.length === 1 && d9b.comments[0].author === 'Sarah - Eng', 'Comment GET failed');
    console.log('9. [PASS] Stakeholder Comment loop verified ->', d9b.comments[0].author + ':', d9b.comments[0].body);

    // 10. Gumroad Cancellation Webhook -> Auto-downgrades user back to Free
    const cancelBody = new URLSearchParams({
      resource_name: 'cancellation',
      product_id: 'mvwnYquQ_XmEmsD-_YNlXw==',
      email: 'alex@protohub.dev',
      subscription_id: 'sub_abc_001',
      cancelled: 'true',
      cancelled_at: '2026-12-24T03:15:00Z',
    }).toString();

    const r10 = await fetch(`${base}/api/webhooks/gumroad?token=${WEBHOOK_SECRET}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cancelBody,
    });
    const d10 = await r10.json();
    assert(r10.status === 200 && d10.plan === 'free' && d10.status === 'canceled', 'Cancellation downgrade failed');
    console.log('10. [PASS] Gumroad Cancellation Webhook auto-downgraded user ->', JSON.stringify(d10));

    // 11. Post-downgrade Studio Token verify -> 400 Free plan
    const r11 = await fetch(`${base}/api/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey: 'ph_demo_token_alex_123456' }),
    });
    const d11 = await r11.json();
    assert(r11.status === 400 && d11.valid === false && d11.plan === 'free', 'Downgraded user should no longer be Pro');
    console.log('11. [PASS] Post-downgrade Token verify revoked Pro ->', JSON.stringify(d11));

    console.log('\n🎉 ALL 11 SAAS E2E CHECKS PASSED! (DB view_count=' + db.shares[0].view_count + ', webhook_events=' + db.webhook_events.length + ')\n');
  } finally {
    nextProc.kill();
    mockServer.close();
  }
}

main().catch((err) => {
  console.error('\n❌ E2E FAILED:', err);
  process.exit(1);
});
