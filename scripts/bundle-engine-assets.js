const fs = require('fs');
const path = require('path');

const engineDir = path.join(__dirname, '..', 'engine', 'assets');
const editorDir = path.join(__dirname, '..', 'assets', 'annotation-editor');
const outputFile = path.join(__dirname, '..', 'src', 'engine-assets.js');

function readFileOrEmpty(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

const assets = {
  editorCss: readFileOrEmpty(path.join(editorDir, 'prototype-annotation-editor.css')),
  editorJs: readFileOrEmpty(path.join(editorDir, 'prototype-annotation-editor.js')),
  mobileCss: readFileOrEmpty(path.join(engineDir, 'mobile-annotation', 'mobile-annotation.css')),
  mobileShell: readFileOrEmpty(path.join(engineDir, 'mobile-annotation', 'mobile-annotation-shell.html')),
  mobileRuntime: readFileOrEmpty(path.join(engineDir, 'mobile-annotation', 'mobile-annotation-runtime.js')),
  webCss: readFileOrEmpty(path.join(engineDir, 'web-annotation', 'web-annotation.css')),
  webShell: readFileOrEmpty(path.join(engineDir, 'web-annotation', 'web-annotation-shell.html')),
  webRuntime: readFileOrEmpty(path.join(engineDir, 'web-annotation', 'web-annotation-runtime.js')),
  markedJs: readFileOrEmpty(path.join(engineDir, 'web-annotation', 'marked.umd.js')),
  mermaidJs: readFileOrEmpty(path.join(engineDir, 'web-annotation', 'mermaid.min.js'))
};

const fileContent = `/**
 * ProtoHub 原生官方审阅与标注引擎全量资产包
 */
window.__PROTO_ENGINE_ASSETS__ = ${JSON.stringify(assets, null, 2)};
`;

fs.writeFileSync(outputFile, fileContent, 'utf8');
console.log('✅ engine-assets.js 生成完毕！大小:', fileContent.length, '字节');
