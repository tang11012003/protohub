#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const outDir = path.join(rootDir, 'demo-site');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const from = path.join(srcDir, entry.name);
  const to = path.join(outDir, entry.name);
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

console.log(`Built static online demo at: ${outDir}`);
