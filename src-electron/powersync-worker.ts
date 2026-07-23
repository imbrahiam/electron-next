import path from "node:path";
import { createRequire } from "node:module";
import {
  getPowerSyncExtensionFilename,
  startPowerSyncWorker,
} from "@powersync/node/worker.js";

const require = createRequire(import.meta.url);

// In the packaged app the PowerSync dylib cannot dlopen from inside app.asar;
// redirect to the copy electron-builder leaves in app.asar.unpacked.
startPowerSyncWorker({
  extensionPath: () => {
    const libDir = path
      .join(path.dirname(require.resolve("@powersync/node/package.json")), "lib")
      .replace("app.asar", "app.asar.unpacked");
    return path.join(libDir, getPowerSyncExtensionFilename());
  },
});
