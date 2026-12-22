import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwrightPath = 'C:/Users/30433/.agents/skills/laowu/node_modules/playwright';
const { chromium } = require(playwrightPath);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs');
fs.mkdirSync(outDir, { recursive: true });

const PORT = 9128;

async function waitForServer(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not start in time');
}

async function installSmoothCursor(page) {
  await page.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('demo-cursor')) return;
      const cur = document.createElement('div');
      cur.id = 'demo-cursor';
      cur.style.cssText = `
        position: fixed; left: -40px; top: -40px; width: 20px; height: 20px;
        border-radius: 999px; background: rgba(37, 99, 235, 0.22);
        border: 2px solid #2563eb; pointer-events: none; z-index: 2147483647;
        transform: translate(-50%, -50%); transition: transform 0.12s ease, background 0.12s ease;
      `;
      document.body.appendChild(cur);
      window.addEventListener('mousemove', (e) => {
        cur.style.left = e.clientX + 'px';
        cur.style.top = e.clientY + 'px';
      }, true);
      window.addEventListener('mousedown', () => {
        cur.style.transform = 'translate(-50%, -50%) scale(0.72)';
        cur.style.background = 'rgba(37, 99, 235, 0.5)';
      }, true);
      window.addEventListener('mouseup', () => {
        cur.style.transform = 'translate(-50%, -50%) scale(1)';
        cur.style.background = 'rgba(37, 99, 235, 0.22)';
      }, true);
    });
  });
}

async function moveAndClick(page, selector, pauseAfter = 1200) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: 'visible', timeout: 6000 });
  const box = await loc.boundingBox();
  if (!box) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy, { steps: 24 });
  await page.waitForTimeout(220);
  await page.mouse.down();
  await page.waitForTimeout(90);
  await page.mouse.up();
  await page.waitForTimeout(pauseAfter);
}

async function main() {
  const serverProc = spawn('node', ['./bin/protohub.js', './examples', '--no-open', '--port', String(PORT)], {
    cwd: rootDir,
    stdio: 'ignore',
  });

  try {
    await waitForServer(`http://127.0.0.1:${PORT}/api/project/info`);

    const browser = await chromium.launch({
      headless: true,
      executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args: ['--no-sandbox'],
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 760 },
      recordVideo: {
        dir: outDir,
        size: { width: 1280, height: 760 },
      },
    });

    const page = await context.newPage();
    await installSmoothCursor(page);

    // Ensure English default
    await page.addInitScript(() => {
      localStorage.setItem('protohub_lang', 'en');
    });

    // 1. Open Studio (0:00 - 0:03)
    await page.goto(`http://127.0.0.1:${PORT}/studio/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2400);

    // 2. Click annotation card #2 then #1 to show live pin highlight (0:03 - 0:07)
    await moveAndClick(page, '.annotation-card[data-idx="1"]', 1400);
    await moveAndClick(page, '.annotation-card[data-idx="0"]', 1400);

    // 3. Switch to SaaS Billing Web prototype tab & Desktop view (0:07 - 0:11)
    await moveAndClick(page, '.page-tab-item:nth-child(2)', 1300);
    await moveAndClick(page, '#btn-view-pc', 1500);

    // 4. Drag right sidebar resizer smoothly (0:11 - 0:14)
    const resizerBox = await page.locator('#resizer-right').boundingBox();
    if (resizerBox) {
      const rx = resizerBox.x + resizerBox.width / 2;
      const ry = resizerBox.y + resizerBox.height / 2;
      await page.mouse.move(rx, ry, { steps: 18 });
      await page.mouse.down();
      await page.mouse.move(rx - 90, ry, { steps: 20 });
      await page.waitForTimeout(500);
      await page.mouse.move(rx, ry, { steps: 18 });
      await page.mouse.up();
      await page.waitForTimeout(700);
    }

    // 5. Enter Annotate Edit Mode (0:14 - 0:20)
    await moveAndClick(page, '#btn-toggle-inspect', 2400);

    // Click "+ Add Pin" inside iframe editor to showcase pick banner
    const iframe = page.frameLocator('#preview-iframe');
    const addPinBtn = iframe.locator('button:has-text("Add Pin"), button:has-text("新增标注")').first();
    if (await addPinBtn.isVisible().catch(() => false)) {
      const btnBox = await addPinBtn.boundingBox();
      if (btnBox) {
        await page.mouse.move(btnBox.x + btnBox.width / 2, btnBox.y + btnBox.height / 2, { steps: 20 });
        await page.waitForTimeout(200);
        await addPinBtn.click();
        await page.waitForTimeout(2000);
      }
    }

    // 6. Exit Edit Mode & Open Share -> Cloud Share Pro Modal (0:20 - 0:25)
    await moveAndClick(page, '#btn-toggle-inspect', 1300);
    await moveAndClick(page, '#btn-share-menu', 1200);
    await moveAndClick(page, '#btn-open-cloud-share', 2400);

    const videoPath = await page.video().path();
    await context.close();
    await browser.close();

    const finalWebm = path.join(outDir, 'protohub-demo.webm');
    fs.renameSync(videoPath, finalWebm);
    console.log('RECORDED_WEBM=' + finalWebm);
  } finally {
    serverProc.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
