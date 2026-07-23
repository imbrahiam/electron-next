const allowedExternalProtocols = new Set(["https:"]);

export function isAppUrl(value: string, appOrigin: string): boolean {
  try {
    return new URL(value).origin === new URL(appOrigin).origin;
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return allowedExternalProtocols.has(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}
