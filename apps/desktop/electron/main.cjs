const { app, BrowserWindow, dialog, screen, ipcMain, shell, protocol, net, session } = require("electron");
const path = require("path");
const fs = require("fs");
const { createLogger } = require("./services/logging.cjs");
const { scanLibraryRoots } = require("./services/media/mediaScan.cjs");
const {
  isAllowedExternalUrl,
} = require("./services/protocol.cjs");
const {
  registerPrivilegedSchemes,
  createLocalMediaProtocolHandler,
} = require("./services/media/localMediaProtocol.cjs");
const { createLocalMediaAccess } = require("./services/media/localMediaAccess.cjs");
const {
  appPrivilegedScheme,
  createAppProtocolHandler,
} = require("./services/appProtocol.cjs");
const { registerMainIpcHandlers } = require("./services/mainIpc.cjs");
const { registerStreamResolveHandler } = require("./services/media/streamResolve.cjs");
const { livePrivilegedScheme, createLiveProxyHandler } = require("./services/live/liveProxy.cjs");
const { registerDiscordRpcHandlers } = require("./services/integrations/rpc.cjs");
const { registerTvDiscovery } = require("./services/integrations/tvDiscovery.cjs");
const { createMainWindow } = require("./services/window.cjs");
const { registerThemeHandlers } = require("./services/appearance/themes.cjs");

registerPrivilegedSchemes(protocol, [appPrivilegedScheme, livePrivilegedScheme]);

app.setName("Raffi");
const { logToFile } = createLogger(app);

let autoUpdater = null;
try {
  ({ autoUpdater } = require("electron-updater"));
} catch (err) {
  logToFile("Failed to load electron-updater", err);
}

const pendingAppUserModelId =
  process.platform === "win32" ? "al.kaleid.raffi" : null;

logToFile("Main process booting");

app.on("ready", () => {
  logToFile("App ready");
});

app.on("render-process-gone", (_event, details) => {
  logToFile("Render process gone", details);
});

app.on("child-process-gone", (_event, details) => {
  logToFile("Child process gone", details);
});

let mainWindow;
let fileToOpen = null;
const localMediaAccess = createLocalMediaAccess({ logToFile });



const DEFAULT_WINDOW_WIDTH = 1778;
const DEFAULT_WINDOW_HEIGHT = 1000;

const isDev = !app.isPackaged;
const electronRuntimeDir = path.join(app.getAppPath(), isDev ? "electron" : "electron-dist");
const linuxDesktopId = "raffi";
if (process.platform === "linux") {
  const enabledFeatures = new Set(
    app.commandLine
      .getSwitchValue("enable-features")
      .split(",")
      .map((feature) => feature.trim())
      .filter(Boolean),
  );
  enabledFeatures.add("AcceleratedVideoDecoder");

  try {
    const hasNvidiaGpu = fs
      .readdirSync("/sys/class/drm")
      .filter((entry) => /^card\d+$/.test(entry))
      .some((entry) => {
        const vendorPath = path.join("/sys/class/drm", entry, "device/vendor");
        return fs.readFileSync(vendorPath, "utf8").trim() === "0x10de";
      });
    if (hasNvidiaGpu) {
      enabledFeatures.add("VaapiOnNvidiaGPUs");
    }
  } catch {}

  app.commandLine.appendSwitch(
    "enable-features",
    [...enabledFeatures].join(","),
  );
  app.commandLine.appendSwitch("class", linuxDesktopId);
}
if (process.platform === "linux" && !isDev) {
  try {
    app.setDesktopName(`${linuxDesktopId}.desktop`);
  } catch {
    // ignore
  }
}

const gotTheLock = app.requestSingleInstanceLock();
logToFile(`Single instance lock: ${gotTheLock ? "acquired" : "denied"}`);

async function sendOpenFile(filePath) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const playableUrl = await localMediaAccess.authorizeTrustedFile(filePath);
    mainWindow.webContents.send("open-file", playableUrl);
  } catch (error) {
    logToFile("Failed to authorize opened media file", error);
  }
}

app.on("open-file", (event, path) => {
  event.preventDefault();
  fileToOpen = path;
  if (mainWindow && mainWindow.webContents) {
    mainWindow.__raffiMiniPlayer?.exit?.({ focus: false });
    void sendOpenFile(fileToOpen);
    fileToOpen = null;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

if (!gotTheLock) {
  logToFile("Another instance is running; quitting");
  app.quit();
} else {
  app.on("second-instance", (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      mainWindow.__raffiMiniPlayer?.exit?.({ focus: false });
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();

      const filePath = commandLine[commandLine.length - 1];
      if (filePath && !filePath.startsWith("-") && filePath !== ".") {
        void sendOpenFile(filePath);
      }
    }
  });
}

function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return;
  }
  mainWindow = createMainWindow({
    BrowserWindow,
    screen,
    fs,
    path,
    isDev,
    autoUpdater,
    logToFile,
    baseDir: electronRuntimeDir,
    resourcesPath: process.resourcesPath,
    shell,
    isAllowedExternalUrl,
    defaultWindowWidth: DEFAULT_WINDOW_WIDTH,
    defaultWindowHeight: DEFAULT_WINDOW_HEIGHT,
    fileToOpen,
    authorizeLocalMediaPath: (filePath) => localMediaAccess.authorizeTrustedFile(filePath),
    setFileToOpen: (value) => {
      fileToOpen = value;
    },
  });
}

app.whenReady().then(async () => {
  logToFile("App whenReady start");
  await localMediaAccess.loadRoots(path.join(app.getPath("userData"), "local-library-roots.json"));
  if (!isDev) {
    try {
      createAppProtocolHandler({
        protocol,
        net,
        distPath: path.join(electronRuntimeDir, "..", "dist"),
        logToFile,
      });
    } catch (error) {
      logToFile("Failed to register packaged app protocol", error);
    }
  }
  try {
    createLocalMediaProtocolHandler({ protocol, net, logToFile, localMediaAccess });
  } catch (error) {
    logToFile("Failed to register raffi-media protocol", error);
  }
  try {
    createLiveProxyHandler({ protocol, session, logToFile });
  } catch (error) {
    logToFile("Failed to register raffi-live protocol", error);
  }
  if (pendingAppUserModelId) {
    app.setAppUserModelId(pendingAppUserModelId);
  }

  if (process.platform === "win32" || process.platform === "linux") {
    const argv = process.argv;
    let filePath = null;
    if (isDev && argv.length >= 3) {
      filePath = argv[2];
    } else if (!isDev && argv.length >= 2) {
      filePath = argv[1];
    }

    if (filePath && !filePath.startsWith("-")) {
      fileToOpen = filePath;
    }
  }
  createWindow();
});

app.on("activate", () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  mainWindow.__raffiMiniPlayer?.exit?.({ focus: false });
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

registerMainIpcHandlers({
  ipcMain,
  dialog,
  shell,
  fs,
  autoUpdater,
  isAllowedExternalUrl,
  logToFile,
  getMainWindow: () => mainWindow,
  scanLibraryRoots,
  localMediaAccess,
  net,
});
registerStreamResolveHandler({ ipcMain, net });

app.whenReady().then(() => {
  registerThemeHandlers({
    ipcMain,
    shell,
    fs,
    folder: path.join(app.getPath("userData"), "themes"),
    getMainWindow: () => mainWindow,
    logToFile,
  });
});

app.on("window-all-closed", () => {
  logToFile("All windows closed");
  if (process.platform !== "darwin") {
    app.quit();
  }
});

const rpcService = registerDiscordRpcHandlers({ ipcMain });
const tvDiscovery = registerTvDiscovery({ ipcMain, getMainWindow: () => mainWindow, logToFile });

app.on("will-quit", () => {
  tvDiscovery.stop();
  try {
    rpcService.destroyRPC();
  } catch {
    // ignore
  }
});
