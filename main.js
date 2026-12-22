const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const ProtoServer = require('./server');

let mainWindow = null;
let protoServer = null;
let currentPort = null;

const recentFile = path.join(app.getPath('userData'), 'recent_projects.json');

function getRecentProjects() {
  if (fs.existsSync(recentFile)) {
    try {
      return JSON.parse(fs.readFileSync(recentFile, 'utf8'));
    } catch (e) {}
  }
  return [];
}

function saveRecentProject(dirPath) {
  let recents = getRecentProjects();
  recents = recents.filter(p => p !== dirPath);
  recents.unshift(dirPath);
  recents = recents.slice(0, 10);
  try {
    fs.writeFileSync(recentFile, JSON.stringify(recents, null, 2), 'utf8');
  } catch (e) {}
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    title: 'ProtoHub — Spec & Annotation Studio for HTML Prototypes',
    titleBarStyle: 'default',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false // 允许在客户端内方便预览本地内嵌资源
    }
  });

  protoServer = new ProtoServer();
  currentPort = await protoServer.start(9000);

  // 监听外部链接点击
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

// IPC 接口注册
ipcMain.handle('dialog:open-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Select HTML Prototype Project Folder'
  });
  if (!result.canceled && result.filePaths.length > 0) {
    const selectedPath = result.filePaths[0];
    saveRecentProject(selectedPath);
    protoServer.setWorkspace(selectedPath);
    return {
      success: true,
      workspace: selectedPath,
      port: currentPort
    };
  }
  return { canceled: true };
});

ipcMain.handle('project:load-workspace', async (event, dirPath) => {
  if (fs.existsSync(dirPath)) {
    saveRecentProject(dirPath);
    protoServer.setWorkspace(dirPath);
    return {
      success: true,
      workspace: dirPath,
      port: currentPort
    };
  }
  return { success: false, error: 'Directory does not exist' };
});

ipcMain.handle('app:get-recent', async () => {
  return getRecentProjects();
});

ipcMain.handle('dialog:save-file', async (event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: options.title || 'Export File',
    defaultPath: options.defaultPath || 'prototype_bundle.html',
    filters: options.filters || [{ name: 'HTML Files', extensions: ['html'] }]
  });
  return result;
});

ipcMain.handle('system:open-path', async (event, targetPath) => {
  shell.showItemInFolder(targetPath);
});

ipcMain.handle('system:open-external', async (event, url) => {
  if (url) shell.openExternal(url);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (protoServer) protoServer.stop();
  if (process.platform !== 'darwin') app.quit();
});
