const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // ── Window ───────────────────────────────────────────────────────────────
  setIgnoreMouseEvents: (ignore, opts) => ipcRenderer.send('set-ignore-mouse-events', ignore, opts),
  moveWindow:    (delta)    => ipcRenderer.send('move-window', delta),
  resizeWindow:  (size)     => ipcRenderer.send('resize-window', size),
  setPosition:   (pos)      => ipcRenderer.send('set-position', pos),
  ensureWindowVisible: ()    => ipcRenderer.send('ensure-window-visible'),
  getScreenBounds: ()       => ipcRenderer.invoke('get-screen-bounds'),
  showContextMenu: ()       => ipcRenderer.send('show-context-menu'),

  // ── Settings ─────────────────────────────────────────────────────────────
  getSettings:   ()         => ipcRenderer.invoke('get-settings'),
  saveSettings:  (settings) => ipcRenderer.send('save-settings', settings),

  // ── Google Chat Auth ─────────────────────────────────────────────────────
  chatSaveCredentials: (creds) => ipcRenderer.send('chat-save-credentials', creds),
  chatAuthenticate:    ()      => ipcRenderer.invoke('chat-authenticate'),
  chatListSpaces:      ()      => ipcRenderer.invoke('chat-list-spaces'),
  chatSetMonitoredSpaces: (names) => ipcRenderer.send('chat-set-monitored-spaces', names),
  chatGetStatus:       ()      => ipcRenderer.invoke('chat-get-status'),
  chatSignOut:         ()      => ipcRenderer.send('chat-sign-out'),

  // ── Events: Main → Renderer ──────────────────────────────────────────────
  onNotify: (callback) => {
    const handler = (_, payload) => callback(payload);
    ipcRenderer.on('notify', handler);
    return () => ipcRenderer.removeListener('notify', handler);
  },

  onOpenSettings: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('open-settings', handler);
    return () => ipcRenderer.removeListener('open-settings', handler);
  },

  onTestNotification: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('test-notification', handler);
    return () => ipcRenderer.removeListener('test-notification', handler);
  },

  onChatStatus: (callback) => {
    const handler = (_, payload) => callback(payload);
    ipcRenderer.on('chat-status', handler);
    return () => ipcRenderer.removeListener('chat-status', handler);
  },

  onChatPolling: (callback) => {
    const handler = (_, isPolling) => callback(isPolling);
    ipcRenderer.on('chat-polling', handler);
    return () => ipcRenderer.removeListener('chat-polling', handler);
  },
});
