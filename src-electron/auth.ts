import fs from "fs";
import path from "path";
import { app, safeStorage } from "electron";

// Session bearer token for the cloud backend. It is persisted only when the OS
// keychain is available; otherwise it remains in memory for this process.
const tokenFile = () => path.join(app.getPath("userData"), "session.bin");
let memoryToken: string | null = null;

export function getSessionToken(): string | null {
  if (memoryToken) return memoryToken;
  if (!safeStorage.isEncryptionAvailable()) return null;

  try {
    const raw = fs.readFileSync(tokenFile());
    memoryToken = safeStorage.decryptString(raw);
    return memoryToken;
  } catch {
    return null;
  }
}

export function setSessionToken(token: string | null) {
  memoryToken = token;
  if (!token) {
    fs.rmSync(tokenFile(), { force: true });
    return;
  }

  if (!safeStorage.isEncryptionAvailable()) {
    fs.rmSync(tokenFile(), { force: true });
    console.warn("[auth] OS encryption unavailable; session will not persist");
    return;
  }

  const destination = tokenFile();
  const temporary = `${destination}.tmp`;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(temporary, safeStorage.encryptString(token), { mode: 0o600 });
  fs.renameSync(temporary, destination);
}
