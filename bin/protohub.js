#!/usr/bin/env node
'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const ProtoServer = require('../server');

function parseArgs(argv) {
  const args = argv.slice(2);
  let target = null;
  let port = 9000;
  let shouldOpen = true;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (arg === '--port' || arg === '-p') {
      port = Number(args[++i]) || 9000;
    } else if (arg === '--no-open') {
      shouldOpen = false;
    } else if (!arg.startsWith('-') && !target) {
      target = arg;
    }
  }

  return { target, port, shouldOpen };
}

function printHelp() {
  console.log(`
ProtoHub — Spec & Annotation Studio for AI-generated HTML Prototypes

Usage:
  npx protohub [folder-or-html-file] [options]

Options:
  -p, --port <number>   Preferred local port (default: 9000)
  --no-open             Do not automatically open the browser
  -h, --help            Show this help message

Examples:
  npx protohub                         Start with built-in interactive demo
  npx protohub ./my-prototypes         Open a local prototype folder
  npx protohub ./dashboard.html        Open the folder containing dashboard.html
`);
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (_) {}
}

async function main() {
  const { target, port, shouldOpen } = parseArgs(process.argv);

  let workspaceDir;
  if (!target) {
    workspaceDir = path.resolve(__dirname, '..', 'examples');
  } else {
    const resolved = path.resolve(process.cwd(), target);
    if (!fs.existsSync(resolved)) {
      console.error(`[ProtoHub] Error: Path does not exist: ${resolved}`);
      process.exit(1);
    }
    const stat = fs.statSync(resolved);
    workspaceDir = stat.isDirectory() ? resolved : path.dirname(resolved);
  }

  const server = new ProtoServer();
  server.setWorkspace(workspaceDir);
  const actualPort = await server.start(port);
  const lanIp = server.getLanIp();

  const studioUrl = `http://127.0.0.1:${actualPort}/studio/`;
  const previewUrl = `http://127.0.0.1:${actualPort}/`;
  const lanUrl = `http://${lanIp}:${actualPort}/`;

  console.log('');
  console.log('  🚀 ProtoHub Studio is running!');
  console.log(`  ├─ Workspace : ${workspaceDir}`);
  console.log(`  ├─ Studio UI : ${studioUrl}`);
  console.log(`  ├─ Preview   : ${previewUrl}`);
  console.log(`  └─ Mobile LAN: ${lanUrl}`);
  console.log('');
  console.log('  Press Ctrl+C to stop.');

  if (shouldOpen) {
    openBrowser(studioUrl);
  }
}

main().catch((err) => {
  console.error('[ProtoHub] Failed to start:', err.message);
  process.exit(1);
});
