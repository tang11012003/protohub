const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openDirectoryDialog: () => ipcRenderer.invoke('dialog:open-directory'),
  loadWorkspace: (dirPath) => ipcRenderer.invoke('project:load-workspace', dirPath),
  getRecentProjects: () => ipcRenderer.invoke('app:get-recent'),
  saveFileDialog: (options) => ipcRenderer.invoke('dialog:save-file', options),
  showItemInFolder: (targetPath) => ipcRenderer.invoke('system:open-path', targetPath),
  openExternal: (url) => ipcRenderer.invoke('system:open-external', url)
});
