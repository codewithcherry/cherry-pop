const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const Store = require('electron-store');
const { GoogleChatService } = require('./google-chat');
const { AiService } = require('./ai-service');

const store = new Store();

let mainWindow;
let tray;
let chatService;
let aiService;

const isDev = !app.isPackaged;
const WINDOW_WIDTH = 560;
const WINDOW_HEIGHT = 260;
const APP_ICON_PATH = app.isPackaged
  ? path.join(process.resourcesPath, 'assets/icon.png')
  : path.join(__dirname, '../assets/icon.png');

function createWindow() {
  const savedPosition = store.get('windowPosition', { x: null, y: null });
  const workArea = screen.getPrimaryDisplay().workArea;
  const defaultX = workArea.x + workArea.width - WINDOW_WIDTH - 16;
  const defaultY = workArea.y + workArea.height - WINDOW_HEIGHT - 16;

  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: savedPosition.x ?? defaultX,
    y: savedPosition.y ?? defaultY,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    icon: APP_ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Load the Vite dev server or built app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Keep window always on top at the highest level
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setFocusable(true);

  mainWindow.on('moved', () => {
    const [x, y] = mainWindow.getPosition();
    store.set('windowPosition', { x, y });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Initialize Google Chat service after window is ready
  mainWindow.webContents.on('did-finish-load', () => {
    aiService = new AiService(store);
    initChatService();
  });
}

function initChatService() {
  chatService = new GoogleChatService(store, mainWindow, aiService);

  // Auto-restore session if credentials exist
  const clientId     = store.get('chat.clientId');
  const clientSecret = store.get('chat.clientSecret');

  if (clientId && clientSecret && chatService.isAuthenticated()) {
    chatService.restoreSession(clientId, clientSecret).then((ok) => {
      if (ok) {
        chatService.startPolling();
        mainWindow?.webContents.send('chat-status', {
          connected:   true,
          userProfile: chatService.getProfile(),
        });
      }
    }).catch((err) => {
      console.error('[Brainy] Failed to restore session:', err.message);
    });
  } else {
    mainWindow?.webContents.send('chat-status', { connected: false });
  }
}

function createTray() {
  const icon = nativeImage.createFromPath(APP_ICON_PATH);
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show Brainy',
      click: () => { if (mainWindow) mainWindow.show(); },
    },
    {
      label: 'Hide Brainy',
      click: () => { if (mainWindow) mainWindow.hide(); },
    },
    { type: 'separator' },
    {
      label: 'Open Settings',
      click: () => { mainWindow?.webContents.send('open-settings'); },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        chatService?.stopPolling();
        app.quit();
      },
    },
  ]);

  tray.setToolTip('Brainy — AI Desktop Companion');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    }
  });
}

// ─── IPC Handlers — Window ─────────────────────────────────────────────────

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

ipcMain.on('move-window', (event, { deltaX, deltaY }) => {
  if (!mainWindow) return;
  const [x, y] = mainWindow.getPosition();
  const next = { x: Math.round(x + deltaX), y: Math.round(y + deltaY) };
  mainWindow.setPosition(next.x, next.y);
  store.set('windowPosition', next);
});

ipcMain.on('resize-window', (event, { width, height }) => {
  if (mainWindow) {
    mainWindow.setContentSize(width, height);
  }
});

ipcMain.on('set-position', (event, { x, y }) => {
  if (!mainWindow) return;
  const next = { x: Math.round(x), y: Math.round(y) };
  mainWindow.setPosition(next.x, next.y);
  store.set('windowPosition', next);
});

ipcMain.on('ensure-window-visible', () => {
  if (!mainWindow) return;
  const [x, y] = mainWindow.getPosition();
  const display = screen.getDisplayNearestPoint({ x, y });
  const bounds = display.workArea;
  const next = {
    x: Math.max(bounds.x, Math.min(x, bounds.x + bounds.width - WINDOW_WIDTH)),
    y: Math.max(bounds.y, Math.min(y, bounds.y + bounds.height - WINDOW_HEIGHT)),
  };
  mainWindow.setPosition(Math.round(next.x), Math.round(next.y));
  store.set('windowPosition', next);
});

ipcMain.handle('get-screen-bounds', () => {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
});

ipcMain.on('show-context-menu', (event) => {
  const template = [
    {
      label: 'Focus Mode',
      type: 'checkbox',
      checked: store.get('settings.focusMode', false),
      click: (menuItem) => {
        store.set('settings.focusMode', menuItem.checked);
        // If we want the renderer to know, we could send an event, but the service reads from store anyway
      }
    },
    {
      label: 'Mute Notifications',
      type: 'checkbox',
      checked: !store.get('settings.notificationsEnabled', true),
      click: (menuItem) => {
        store.set('settings.notificationsEnabled', !menuItem.checked);
      }
    },
    { type: 'separator' },
    {
      label: 'Settings ⚙️',
      click: () => {
        if (mainWindow) mainWindow.webContents.send('open-settings');
      }
    },
    { type: 'separator' },
    {
      label: 'Test Notification 🔔',
      click: () => {
        if (mainWindow) mainWindow.webContents.send('test-notification');
      }
    },
    { type: 'separator' },
    {
      label: 'Quit Brainy',
      click: () => app.quit()
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  menu.popup({ window: BrowserWindow.fromWebContents(event.sender) });
});

ipcMain.handle('get-settings', () => {
  return {
    ...store.get('settings', {
      focusMode: false,
      notificationsEnabled: true,
      soundEnabled: true,
      runAtStartup: false,
    }),
    apiKey: store.get('ai.apiKey', ''),
    runAtStartup: app.getLoginItemSettings().openAtLogin,
  };
});

ipcMain.on('save-settings', (event, settings) => {
  // Extract API key from general settings to save separately
  const { apiKey, ...rest } = settings;
  store.set('settings', rest);
  if (typeof rest.runAtStartup === 'boolean') {
    app.setLoginItemSettings({
      openAtLogin: rest.runAtStartup,
      openAsHidden: true,
    });
  }
  if (apiKey !== undefined && aiService) {
    aiService.updateApiKey(apiKey);
  }
});

ipcMain.on('notify', (event, payload) => {
  mainWindow?.webContents.send('notify', payload);
});

// ─── IPC Handlers — Google Chat Auth ──────────────────────────────────────

/**
 * Save OAuth credentials (Client ID + Secret) from settings UI.
 */
ipcMain.on('chat-save-credentials', (event, { clientId, clientSecret }) => {
  store.set('chat.clientId', clientId);
  store.set('chat.clientSecret', clientSecret);
});

/**
 * Start OAuth2 flow — opens browser consent page.
 */
ipcMain.handle('chat-authenticate', async () => {
  try {
    const clientId     = store.get('chat.clientId');
    const clientSecret = store.get('chat.clientSecret');

    if (!clientId || !clientSecret) {
      return { success: false, error: 'Client ID and Secret not configured.' };
    }

    await chatService.authenticate(clientId, clientSecret);
    chatService.startPolling();
    mainWindow?.webContents.send('chat-status', {
      connected:   true,
      userProfile: chatService.getProfile(),
    });
    return { success: true };
  } catch (err) {
    console.error('[Brainy] Auth error:', err.message);
    return { success: false, error: err.message };
  }
});

/**
 * Fetch available spaces to let the user choose which to monitor.
 */
ipcMain.handle('chat-list-spaces', async () => {
  try {
    if (!chatService?.isAuthenticated()) {
      return { success: false, error: 'Not authenticated' };
    }
    const spaces = await chatService.listSpaces();
    return { success: true, spaces };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

/**
 * Save which spaces to monitor.
 */
ipcMain.on('chat-set-monitored-spaces', (event, spaceNames) => {
  chatService?.setMonitoredSpaces(spaceNames);
});

/**
 * Get current connection status + monitored spaces.
 */
ipcMain.handle('chat-get-status', () => {
  return {
    connected:       chatService?.isAuthenticated() ?? false,
    monitoredSpaces: store.get('chat.monitoredSpaces', []),
    hasCredentials:  !!(store.get('chat.clientId') && store.get('chat.clientSecret')),
    userProfile:     chatService?.getProfile() ?? store.get('chat.myProfile', null),
  };
});

/**
 * Sign out of Google Chat.
 */
ipcMain.on('chat-sign-out', () => {
  chatService?.signOut();
  mainWindow?.webContents.send('chat-status', { connected: false });
});

// ─── App Lifecycle ─────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    chatService?.stopPolling();
    app.quit();
  }
});

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
