export {};

declare global {
  interface Window {
    desktop: {
      getAppInfo(): Promise<{
        name: string;
        version: string;
        platform: NodeJS.Platform;
      }>;
      openExternal(url: string): Promise<boolean>;
    };
  }
}
