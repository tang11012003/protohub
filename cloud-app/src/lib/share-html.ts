import crypto from 'node:crypto';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-ProtoHub-License',
};

export function generateShareId(): string {
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10);
}

export function sha256Hex(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export function renderPasswordGateHtml(
  shareId: string,
  title: string,
  hasError = false
): string {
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

export function injectCloudCommentWidget(
  html: string,
  shareId: string,
  showWatermark: boolean,
  isPro: boolean,
  checkoutUrl?: string
): string {
  const upgradeLink =
    checkoutUrl ||
    process.env.NEXT_PUBLIC_EARLY_BIRD_CHECKOUT_URL ||
    process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL ||
    'https://tangyun2.gumroad.com/l/puowlg';

  const freeBadge = showWatermark
    ? `<a class="ph-cloud-badge" href="${upgradeLink}" target="_blank" rel="noopener">Free 7-day preview · Built with ProtoHub (Upgrade)</a>`
    : '';
  const commentUi = isPro
    ? `\n  <button class="ph-cloud-btn" id="ph-open-comments">💬 Feedback</button>`
    : '';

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
${
  isPro
    ? `<div id="ph-comment-drawer">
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
</script>`
    : ''
}`;

  return html.includes('</body>') ? html.replace('</body>', `${widget}\n</body>`) : `${html}\n${widget}`;
}
