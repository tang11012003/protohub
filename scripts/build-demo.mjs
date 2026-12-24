#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const landingDir = path.join(rootDir, 'landing');
const outDir = path.join(rootDir, 'demo-site');
const studioOutDir = path.join(outDir, 'studio');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(studioOutDir, { recursive: true });

// 1. Copy official landing page & favicon to root of demo-site
if (fs.existsSync(path.join(landingDir, 'index.html'))) {
  fs.copyFileSync(path.join(landingDir, 'index.html'), path.join(outDir, 'index.html'));
}
if (fs.existsSync(path.join(srcDir, 'favicon.svg'))) {
  fs.copyFileSync(path.join(srcDir, 'favicon.svg'), path.join(outDir, 'favicon.svg'));
}

// 2. Copy Studio interactive demo to /studio/
for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const from = path.join(srcDir, entry.name);
  const to = path.join(studioOutDir, entry.name);
  if (entry.name === 'index.html') {
    let html = fs.readFileSync(from, 'utf8');
    html = html.replace(
      '<script src="i18n.js',
      '<script>window.__PROTOHUB_AUTO_DEMO__ = true;</script>\n  <script src="i18n.js'
    );
    fs.writeFileSync(to, html, 'utf8');
  } else {
    fs.copyFileSync(from, to);
  }
}

// 3. Write CNAME for custom domain on GitHub Pages
fs.writeFileSync(path.join(outDir, 'CNAME'), 'protohub.soulab.abrdns.com\n', 'utf8');

console.log(`Built official landing site + interactive studio demo at: ${outDir}`);
