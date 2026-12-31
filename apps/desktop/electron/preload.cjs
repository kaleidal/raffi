const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    platform: process.platform,
    usesTitleBarOverlay: process.platform === 'win32',
    setActivity: (activity) => ipcRenderer.send('RPC_SET_ACTIVITY', activity),
    clearActivity: () => ipcRenderer.send('RPC_CLEAR_ACTIVITY'),
    enableRPC: () => ipcRenderer.send('RPC_ENABLE'),
    disableRPC: () => ipcRenderer.send('RPC_DISABLE'),
    onOpenFile: (callback) => ipcRenderer.on('open-file', (_event, value) => callback(value)),
    openExternal: (url) => ipcRenderer.invoke('OPEN_EXTERNAL_URL', url),
    getPlayableFileUrl: (file) =>
        ipcRenderer.invoke('LOCAL_MEDIA_AUTHORIZE_SELECTED', webUtils.getPathForFile(file)),
    saveClipPath: (suggestedName) => ipcRenderer.invoke('SAVE_CLIP_DIALOG', suggestedName),
    writeClipFile: (targetPath, data) =>
        ipcRenderer.invoke('WRITE_CLIP_FILE', { targetPath, data }),
    persistClipFile: (sourcePath, targetPath) =>
        ipcRenderer.invoke('PERSIST_CLIP_FILE', { sourcePath, targetPath }),
    fetchCommunityAddons: () => ipcRenderer.invoke('FETCH_COMMUNITY_ADDONS'),
    preflightStream: (url, timeoutMs) =>
        ipcRenderer.invoke('PREFLIGHT_STREAM', { url, timeoutMs }),
    showConfirmDialog: (message, title) =>
        ipcRenderer.invoke('SHOW_CONFIRM_DIALOG', { message, title }),
    showAlertDialog: (message, title) =>
        ipcRenderer.invoke('SHOW_ALERT_DIALOG', { message, title }),
    showSelectDialog: (message, title, options) =>
        ipcRenderer.invoke('SHOW_SELECT_DIALOG', { message, title, options }),
    fetchIntroDbSegments: (imdbId, season, episode) =>
        ipcRenderer.invoke('INTRODB_FETCH_SEGMENTS', { imdbId, season, episode }),
    localLibrary: {
        pickFolder: () => ipcRenderer.invoke('LOCAL_LIBRARY_PICK_FOLDER'),
        getRoots: () => ipcRenderer.invoke('LOCAL_LIBRARY_GET_ROOTS'),
        removeRoot: (root) => ipcRenderer.invoke('LOCAL_LIBRARY_REMOVE_ROOT', root),
        resolve: (filePath) => ipcRenderer.invoke('LOCAL_LIBRARY_RESOLVE', filePath),
        scan: () => ipcRenderer.invoke('LOCAL_LIBRARY_SCAN'),
    },
    windowControls: {
        minimize: () => ipcRenderer.send('WINDOW_MINIMIZE'),
        toggleMaximize: () => ipcRenderer.send('WINDOW_TOGGLE_MAXIMIZE'),
        close: () => ipcRenderer.send('WINDOW_CLOSE'),
        isMaximized: () => ipcRenderer.invoke('WINDOW_IS_MAXIMIZED'),
        syncMiniPlayerState: (state) => ipcRenderer.send('WINDOW_SYNC_MINI_PLAYER_STATE', state),
        exitMiniPlayer: () => ipcRenderer.send('WINDOW_EXIT_MINI_PLAYER'),
        isMiniPlayer: () => ipcRenderer.invoke('WINDOW_IS_MINI_PLAYER'),
        onMaximizedChanged: (callback) => {
            const handler = (_event, value) => callback(value);
            ipcRenderer.on('WINDOW_MAXIMIZED_CHANGED', handler);
            return () => ipcRenderer.removeListener('WINDOW_MAXIMIZED_CHANGED', handler);
        },
        onMiniPlayerChanged: (callback) => {
            const handler = (_event, value) => callback(value);
            ipcRenderer.on('WINDOW_MINI_PLAYER_CHANGED', handler);
            return () => ipcRenderer.removeListener('WINDOW_MINI_PLAYER_CHANGED', handler);
        },
    },
    findNearbyTvs: (callback) => {
        const handler = (_event, value) => callback(value);
        ipcRenderer.on('TV_DISCOVERY_CHANGED', handler);
        ipcRenderer.send('TV_DISCOVERY_START');
        return () => {
            ipcRenderer.removeListener('TV_DISCOVERY_CHANGED', handler);
            ipcRenderer.send('TV_DISCOVERY_STOP');
        };
    },
    readLimboApiDiscovery: () => ipcRenderer.invoke('LIMBO_API_DISCOVERY_READ'),
    onUpdateAvailable: (callback) => {
        const handler = (_event, value) => callback(value);
        ipcRenderer.on('UPDATE_AVAILABLE', handler);
        return () => ipcRenderer.removeListener('UPDATE_AVAILABLE', handler);
    },
    onUpdateDownloaded: (callback) => {
        const handler = (_event, value) => callback(value);
        ipcRenderer.on('UPDATE_DOWNLOADED', handler);
        return () => ipcRenderer.removeListener('UPDATE_DOWNLOADED', handler);
    },
    onUpdateDownloadProgress: (callback) => {
        const handler = (_event, value) => callback(value);
        ipcRenderer.on('UPDATE_DOWNLOAD_PROGRESS', handler);
        return () => ipcRenderer.removeListener('UPDATE_DOWNLOAD_PROGRESS', handler);
    },
    installUpdate: () => ipcRenderer.invoke('UPDATE_INSTALL'),
    themes: {
        read: () => ipcRenderer.invoke('THEMES_READ'),
        openFolder: () => ipcRenderer.invoke('THEMES_OPEN_FOLDER'),
        onChanged: (callback) => {
            const handler = (_event, value) => callback(value);
            ipcRenderer.on('THEMES_CHANGED', handler);
            return () => ipcRenderer.removeListener('THEMES_CHANGED', handler);
        },
    },
    setTheme: (theme) => ipcRenderer.send('WINDOW_SET_THEME', theme),
    toggleFullscreen: () => ipcRenderer.send('WINDOW_TOGGLE_FULLSCREEN'),
    isFullscreen: () => ipcRenderer.invoke('WINDOW_IS_FULLSCREEN'),
    sampleRegion: (rect) => ipcRenderer.invoke('WINDOW_SAMPLE_REGION', rect),
    resolveStream: (url) => ipcRenderer.invoke('STREAM_RESOLVE', url),
    onFullscreenChanged: (callback) => {
        const handler = (_event, value) => callback(value);
        ipcRenderer.on('WINDOW_FULLSCREEN_CHANGED', handler);
        return () => ipcRenderer.removeListener('WINDOW_FULLSCREEN_CHANGED', handler);
    },
});
