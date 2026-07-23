import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  protocol,
  session,
  shell,
  type WebContents,
} from "electron";
import { createHandler } from "@imbrahiam/next-electron-rsc";

import { initDb } from "./db.js";
import { isAppUrl, isSafeExternalUrl } from "./security.js";
import { resolveStandaloneDir } from "./standalone.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const development = !app.isPackaged && process.env.NODE_ENV === "development";
const sourceRoot = app.isPackaged ? process.resourcesPath : app.getAppPath();
const preloadPath = path.join(currentDir, "preload.cjs");

let mainWindow: BrowserWindow | null = null;
let handler: ReturnType<typeof createHandler> | undefined;
let stopInterceptor: (() => void) | undefined;

function appUrl(): string {
  if (!handler) throw new Error("Next.js handler is not ready");
  return (
    (handler as typeof handler & { appUrl?: string }).appUrl ??
    handler.localhostUrl
  );
}

function senderIsTrusted(contents: WebContents): boolean {
  return Boolean(handler && isAppUrl(contents.getURL(), appUrl()));
}

async function openExternal(value: string): Promise<boolean> {
  if (!isSafeExternalUrl(value)) return false;
  await shell.openExternal(value);
  return true;
}

function secureWebContents(contents: WebContents): void {
  if (!handler) throw new Error("Next.js handler is not ready");

  contents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void openExternal(url);
    return { action: "deny" };
  });

  contents.on("will-navigate", (event, url) => {
    if (handler && isAppUrl(url, appUrl())) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) void openExternal(url);
  });

  contents.on("will-attach-webview", (event) => event.preventDefault());
}

function findIcon(): string | undefined {
  const candidates = [
    path.join(sourceRoot, "assets", "icon.ico"),
    path.join(app.getAppPath(), "assets", "icon.ico"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
}

async function createWindow(): Promise<void> {
  if (!handler) throw new Error("Next.js handler is not ready");

  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 760,
    minHeight: 560,
    show: false,
    backgroundColor: "#ffffff",
    icon: findIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: development,
    },
  });
  mainWindow = window;
  secureWebContents(window.webContents);

  window.once("ready-to-show", () => window.show());
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });

  await window.loadURL(appUrl());
}

async function bootstrap(): Promise<void> {
  if (!handler) throw new Error("Next.js handler was not created");

  // Route Handlers read the local database immediately, so initialization must
  // complete before the renderer can make its first request.
  await initDb();

  await (handler as typeof handler & { ready?: Promise<void> }).ready;
  stopInterceptor = await handler.createInterceptor({
    session: session.defaultSession,
  });

  session.defaultSession.setPermissionRequestHandler(
    (_webContents, _permission, callback) => callback(false),
  );
  Menu.setApplicationMenu(null);

  ipcMain.handle("app:get-info", (event) => {
    if (!senderIsTrusted(event.sender)) throw new Error("Untrusted IPC sender");
    return {
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
    };
  });
  ipcMain.handle("app:open-external", async (event, value: unknown) => {
    if (!senderIsTrusted(event.sender) || typeof value !== "string") return false;
    return openExternal(value);
  });

  await createWindow();
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  const productionDir = development
    ? path.join(sourceRoot, ".next", "standalone")
    : resolveStandaloneDir(sourceRoot, app.getName());

  // The 0.3 bridge must register its protocol before Electron becomes ready.
  // Creating it here also works with 0.4, whose handler is session-scoped.
  handler = createHandler({
    protocol,
    dev: development,
    dir: productionDir,
    hostname: "localhost",
    port: 3000,
    turbo: true,
  });

  app.on("second-instance", () => {
    if (!mainWindow) void createWindow();
    else {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(bootstrap).catch((error) => {
    console.error("[main] startup failed", error);
    app.exit(1);
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    stopInterceptor?.();
    void handler?.stopDevServer?.();
  });
}

process.on("SIGINT", () => app.quit());
process.on("SIGTERM", () => app.quit());
