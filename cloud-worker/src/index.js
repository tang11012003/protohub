/**
 * ProtoHub Cloud Worker (Cloudflare Workers + R2 + KV + Polar.sh)
 *
 * Endpoints:
 *   GET  /api/health                  -> Health & public config check
 *   POST /api/license/verify          -> Validate a Polar.sh Pro License Key
 *   POST /api/shares                  -> Upload a self-contained HTML prototype to R2 (returns share URL)
 *   GET  /s/:id                       -> Render hosted prototype (with optional password gate)
 *   GET  /api/shares/:id/comments     -> Fetch stakeholder comments (for pulling back into local AI agents)
 *   POST /api/shares/:id/comments     -> Submit a stakeholder comment on a hosted prototype
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-ProtoHub-License',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
  });
}

function generateShareId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validate a Pro License Key against Gumroad, Lemon Squeezy, or Creem.io.
 * - Gumroad:        POST https://api.gumroad.com/v2/licenses/verify (public endpoint, checks GUMROAD_PRODUCT_IDS)
 * - Lemon Squeezy:  POST https://api.lemonsqueezy.com/v1/licenses/validate (public endpoint)
 * - Creem.io:       POST https://api.creem.io/v1/licenses/validate (requires secret CREEM_API_KEY)
 */
async function validateProLicense(licenseKey, env) {
  if (!licenseKey || typeof licenseKey !== 'string') {
    return { valid: false, plan: 'free', reason: 'Missing license key' };
  }
  const trimmed = licenseKey.trim();
  const provider = (env.BILLING_PROVIDER || 'gumroad').toLowerCase();

  try {
    if (provider === 'gumroad') {
      const productIds = String(env.GUMROAD_PRODUCT_IDS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (productIds.length === 0) {
        return {
          valid: false,
          plan: 'free',
          provider: 'gumroad',
          reason: 'GUMROAD_PRODUCT_IDS is not configured on the Cloud Worker yet.',
        };
      }
      for (const productId of productIds) {
        const form = new URLSearchParams();
        form.set('product_id', productId);
        form.set('license_key', trimmed);
        form.set('increment_uses_count', 'false');
        const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
        const data = await res.json().catch(() => ({}));
        const p = data.purchase || {};
        const revoked = Boolean(p.refunded || p.chargebacked || p.subscription_ended_at || p.subscription_failed_at);
        if (data.success && !revoked) {
          return {
            valid: true,
            plan: 'pro',
            provider: 'gumroad',
            status: 'active',
            productId,
            expiresAt: null,
          };
        }
      }
      return {
        valid: false,
        plan: 'free',
        provider: 'gumroad',
        reason: 'Invalid, refunded, or expired Gumroad license key',
      };
    }

    if (provider === 'lemonsqueezy') {
      const form = new URLSearchParams();
      form.set('license_key', trimmed);
      const res = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      const storeMatch = !env.LEMONSQUEEZY_STORE_ID || String(data?.meta?.store_id || '') === String(env.LEMONSQUEEZY_STORE_ID);
      const isActive = Boolean(data.valid && storeMatch && data?.license_key?.status !== 'disabled' && data?.license_key?.status !== 'expired');
      return {
        valid: isActive,
        plan: isActive ? 'pro' : 'free',
        provider: 'lemonsqueezy',
        status: data?.license_key?.status || (isActive ? 'active' : 'invalid'),
        expiresAt: data?.license_key?.expires_at || null,
        reason: isActive ? undefined : (data.error || 'Invalid or expired Lemon Squeezy license key'),
      };
    }

    // Default: Creem.io
    const apiKey = env.CREEM_API_KEY;
    if (!apiKey) {
      return {
        valid: false,
        plan: 'free',
        provider: 'creem',
        reason: 'CREEM_API_KEY secret is not configured on the Cloud Worker yet.',
      };
    }

    const res = await fetch('https://api.creem.io/v1/licenses/validate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ key: trimmed }),
    });
    const data = await res.json().catch(() => ({}));
    const isActive = res.ok && (data.status === 'active' || data.valid === true);
    return {
      valid: isActive,
      plan: isActive ? 'pro' : 'free',
      provider: 'creem',
      status: data.status || (isActive ? 'active' : 'invalid'),
      expiresAt: data.expires_at || null,
      reason: isActive ? undefined : (data.message || data.error || `Invalid Creem license key (${res.status})`),
    };
  } catch (err) {
    return { valid: false, plan: 'free', provider, reason: `License validation error: ${err.message}` };
  }
}

function renderPasswordGateHtml(shareId, title, hasError = false) {
  const safeTitle = String(title || 'Protected Prototype').replace(/[<>&"]/g, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — ProtoHub Cloud</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0f172a; font-family:system-ui,-apple-system,sans-serif; color:#f8fafc; }
    .card { width:100%; max-width:380px; background:#1e293b; border:1px solid #334155; border-radius:16px; padding:28px; box-shadow:0 20px 40px rgba(0,0,0,0.4); }
    h1 { margin:0 0 8px 0; font-size:18px; }
    p { margin:0 0 18px 0; font-size:13px; color:#94a3b8; line-height:1.5; }
    input { width:100%; box-sizing:border-box; padding:11px 12px; border-radius:8px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px; margin-bottom:12px; }
    button { width:100%; padding:11px; border:none; border-radius:8px; background:#2563eb; color:#fff; font-weight:700; font-size:14px; cursor:pointer; }
    button:hover { background:#1d4ed8; }
    .err { color:#fca5a5; font-size:12px; margin-bottom:12px; }
  </style>
</head>
<body>
  <form class="card" method="GET" action="/s/${shareId}">
    <h1>🔒 ${safeTitle}</h1>
    <p>This prototype spec is password protected. Enter the access passcode to view.</p>
    ${hasError ? '<div class="err">Incorrect passcode. Please try again.</div>' : ''}
    <input type="password" name="pass" placeholder="Enter passcode" required autofocus />
    <button type="submit">Unlock Prototype</button>
  </form>
</body>
</html>`;
}

function injectCloudCommentWidget(html, shareId, showWatermark, isPro, checkoutUrl) {
  const upgradeLink = checkoutUrl || 'https://tangyun2.gumroad.com/l/puowlg';
  const freeBadge = showWatermark
    ? `<a class="ph-cloud-badge" href="${upgradeLink}" target="_blank" rel="noopener">Free 7-day preview · Built with ProtoHub (Upgrade)</a>`
    : '';
  const commentUi = isPro ? `
  <button class="ph-cloud-btn" id="ph-open-comments">💬 Feedback</button>` : '';
  const widget = `
<style id="protohub-cloud-widget-style">
  #ph-cloud-fab { position:fixed; bottom:18px; left:18px; z-index:2147483600; display:flex; gap:8px; align-items:center; font-family:system-ui,-apple-system,sans-serif; }
  .ph-cloud-btn { background:#0f172a; color:#fff; border:1px solid rgba(255,255,255,0.14); border-radius:999px; padding:8px 14px; font-size:12px; font-weight:600; cursor:pointer; box-shadow:0 6px 18px rgba(15,23,42,0.28); }
  .ph-cloud-btn:hover { background:#1e293b; }
  .ph-cloud-badge { background:rgba(255,255,255,0.94); color:#334155; border:1px solid #cbd5e1; border-radius:999px; padding:6px 12px; font-size:11px; text-decoration:none; font-weight:600; box-shadow:0 4px 12px rgba(15,23,42,0.12); }
  .ph-cloud-badge:hover { color:#2563eb; border-color:#93c5fd; }
  #ph-comment-drawer { position:fixed; bottom:62px; left:18px; width:320px; max-height:420px; background:#fff; border:1px solid #e2e8f0; border-radius:12px; box-shadow:0 16px 40px rgba(15,23,42,0.22); z-index:2147483601; display:none; flex-direction:column; overflow:hidden; font-family:system-ui,-apple-system,sans-serif; color:#0f172a; }
  #ph-comment-drawer.is-open { display:flex; }
  .ph-cd-head { padding:12px 14px; border-bottom:1px solid #e2e8f0; font-weight:700; font-size:13px; display:flex; justify-content:space-between; align-items:center; }
  .ph-cd-list { flex:1; overflow-y:auto; padding:10px 14px; display:flex; flex-direction:column; gap:8px; max-height:220px; }
  .ph-cd-item { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px; font-size:12px; }
  .ph-cd-form { padding:10px 14px; border-top:1px solid #e2e8f0; display:flex; flex-direction:column; gap:6px; }
  .ph-cd-form input, .ph-cd-form textarea { width:100%; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:6px; padding:6px 8px; font-size:12px; font-family:inherit; }
  .ph-cd-form button { background:#2563eb; color:#fff; border:none; border-radius:6px; padding:7px; font-size:12px; font-weight:600; cursor:pointer; }
</style>
<div id="ph-cloud-fab">${commentUi}${freeBadge}</div>
${isPro ? `<div id="ph-comment-drawer">
  <div class="ph-cd-head"><span>Stakeholder Feedback</span><button id="ph-close-comments" style="border:none;background:none;cursor:pointer;color:#64748b;">✕</button></div>
  <div class="ph-cd-list" id="ph-cd-list"><div style="color:#94a3b8;font-size:12px;">Loading comments...</div></div>
  <form class="ph-cd-form" id="ph-cd-form">
    <input id="ph-cd-author" placeholder="Your name (e.g., Alex - Eng)" required />
    <textarea id="ph-cd-body" rows="2" placeholder="Leave spec feedback or edge-case note..." required></textarea>
    <button type="submit">Post Feedback</button>
  </form>
</div>
<script>
(function(){
  const shareId = ${JSON.stringify(shareId)};
  const drawer = document.getElementById('ph-comment-drawer');
  const list = document.getElementById('ph-cd-list');
  const form = document.getElementById('ph-cd-form');
  async function loadComments(){
    try {
      const r = await fetch('/api/shares/' + shareId + '/comments');
      const d = await r.json();
      const items = d.comments || [];
      list.innerHTML = items.length ? items.map(c => '<div class="ph-cd-item"><div style="font-weight:700;margin-bottom:2px;">' + c.author + ' <span style="font-weight:400;color:#94a3b8;font-size:10px;">' + (c.createdAt || '').slice(0,16).replace('T',' ') + '</span></div><div>' + c.body + '</div></div>').join('') : '<div style="color:#94a3b8;font-size:12px;">No feedback yet. Be the first to comment!</div>';
    } catch (_) {}
  }
  document.getElementById('ph-open-comments').onclick = () => { drawer.classList.toggle('is-open'); if (drawer.classList.contains('is-open')) loadComments(); };
  document.getElementById('ph-close-comments').onclick = () => drawer.classList.remove('is-open');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const author = document.getElementById('ph-cd-author').value.trim();
    const body = document.getElementById('ph-cd-body').value.trim();
    if (!author || !body) return;
    await fetch('/api/shares/' + shareId + '/comments', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ author, body }) });
    document.getElementById('ph-cd-body').value = '';
    loadComments();
  };
})();
</script>` : ''}`;
  return html.includes('</body>') ? html.replace('</body>', `${widget}\n</body>`) : `${html}\n${widget}`;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const { pathname } = url;

    // 1. Health check
    if (pathname === '/api/health') {
      return json({
        ok: true,
        service: 'protohub-cloud',
        checkoutUrl: env.PRO_CHECKOUT_URL || 'https://polar.sh',
      });
    }

    // 2. Verify Polar.sh Pro License
    if (pathname === '/api/license/verify' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const result = await validateProLicense(body.licenseKey, env);
      return json(result, result.valid ? 200 : 400);
    }

    // 3. Create Cloud Share (Upload single-file HTML to R2)
    if (pathname === '/api/shares' && request.method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body || !body.html) {
        return json({ error: 'Missing required field: html' }, 400);
      }

      const licenseKey = request.headers.get('X-ProtoHub-License') || body.licenseKey || '';
      const license = licenseKey ? await validateProLicense(licenseKey, env) : { valid: false, plan: 'free' };
      const isPro = license.valid && license.plan === 'pro';

      // Enforce Pro-only gates cleanly
      if (body.password && !isPro) {
        return json({ error: 'Password protection requires ProtoHub Pro.', upgradeRequired: true, checkoutUrl: env.PRO_CHECKOUT_URL }, 403);
      }
      if (body.removeWatermark && !isPro) {
        return json({ error: 'Removing watermark requires ProtoHub Pro.', upgradeRequired: true, checkoutUrl: env.PRO_CHECKOUT_URL }, 403);
      }

      const shareId = generateShareId();
      const freeDays = Number(env.FREE_TTL_DAYS || 7);
      const ttlDays = isPro ? (body.ttlDays ? Number(body.ttlDays) : null) : freeDays;
      const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 86400 * 1000).toISOString() : null;
      const passwordHash = body.password ? await sha256Hex(String(body.password)) : null;

      if (env.SHARES_BUCKET) {
        await env.SHARES_BUCKET.put(`shares/${shareId}.html`, body.html, {
          httpMetadata: { contentType: 'text/html; charset=utf-8' },
        });
      } else {
        await env.SHARES_META.put(`html:${shareId}`, body.html);
      }

      const meta = {
        id: shareId,
        title: String(body.title || 'Untitled Prototype').slice(0, 120),
        plan: isPro ? 'pro' : 'free',
        passwordHash,
        removeWatermark: Boolean(isPro && body.removeWatermark),
        createdAt: new Date().toISOString(),
        expiresAt,
      };
      await env.SHARES_META.put(`meta:${shareId}`, JSON.stringify(meta));

      const shareUrl = `${url.origin}/s/${shareId}`;
      return json({
        ok: true,
        id: shareId,
        shareUrl,
        commentsApiUrl: `${url.origin}/api/shares/${shareId}/comments`,
        plan: meta.plan,
        expiresAt: meta.expiresAt,
        passwordProtected: Boolean(passwordHash),
      });
    }

    // 4. Serve Hosted Prototype (/s/:id)
    const shareMatch = pathname.match(/^\/s\/([a-z0-9]+)$/i);
    if (shareMatch && request.method === 'GET') {
      const shareId = shareMatch[1];
      const metaRaw = await env.SHARES_META.get(`meta:${shareId}`);
      if (!metaRaw) {
        return new Response('Prototype link not found or expired.', { status: 404 });
      }
      const meta = JSON.parse(metaRaw);
      if (meta.expiresAt && new Date(meta.expiresAt) < new Date()) {
        return new Response('This prototype share link has expired.', { status: 410 });
      }

      if (meta.passwordHash) {
        const pass = url.searchParams.get('pass');
        if (!pass) {
          return new Response(renderPasswordGateHtml(shareId, meta.title, false), {
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        const hashed = await sha256Hex(pass);
        if (hashed !== meta.passwordHash) {
          return new Response(renderPasswordGateHtml(shareId, meta.title, true), {
            status: 401,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
      }

      let rawHtml = null;
      if (env.SHARES_BUCKET) {
        const obj = await env.SHARES_BUCKET.get(`shares/${shareId}.html`);
        rawHtml = obj ? await obj.text() : null;
      } else {
        rawHtml = await env.SHARES_META.get(`html:${shareId}`);
      }
      if (!rawHtml) {
        return new Response('Prototype HTML asset missing.', { status: 404 });
      }
      const enhancedHtml = injectCloudCommentWidget(rawHtml, shareId, !meta.removeWatermark, meta.plan === 'pro', env.EARLY_BIRD_CHECKOUT_URL || env.PRO_CHECKOUT_URL);
      return new Response(enhancedHtml, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, max-age=60' },
      });
    }

    // 5. Stakeholder Comments API (/api/shares/:id/comments)
    const commentsMatch = pathname.match(/^\/api\/shares\/([a-z0-9]+)\/comments$/i);
    if (commentsMatch) {
      const shareId = commentsMatch[1];
      const key = `comments:${shareId}`;

      if (request.method === 'GET') {
        const raw = await env.SHARES_META.get(key);
        const comments = raw ? JSON.parse(raw) : [];
        return json({ ok: true, shareId, comments });
      }

      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        if (!body.body || !String(body.body).trim()) {
          return json({ error: 'Comment body is required' }, 400);
        }
        const raw = await env.SHARES_META.get(key);
        const comments = raw ? JSON.parse(raw) : [];
        const entry = {
          id: `cmt_${Date.now()}`,
          author: String(body.author || 'Anonymous').slice(0, 60).replace(/[<>]/g, ''),
          body: String(body.body).slice(0, 2000).replace(/[<>]/g, ''),
          createdAt: new Date().toISOString(),
        };
        comments.push(entry);
        await env.SHARES_META.put(key, JSON.stringify(comments));
        return json({ ok: true, comment: entry }, 201);
      }
    }

    return json({ error: 'Not found' }, 404);
  },
};
