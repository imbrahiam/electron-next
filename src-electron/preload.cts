import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("desktop", {
  getAppInfo: () => ipcRenderer.invoke("app:get-info"),
  openExternal: (url: string) => ipcRenderer.invoke("app:open-external", url),
});
