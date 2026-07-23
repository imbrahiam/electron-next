import fs from "node:fs";
import path from "node:path";

function findServerDirectories(directory: string, depth = 0): string[] {
  if (depth > 5 || !fs.existsSync(directory)) return [];
  if (fs.existsSync(path.join(directory, "server.js"))) return [directory];

  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name !== "node_modules" &&
        !entry.name.startsWith("."),
    )
    .flatMap((entry) =>
      findServerDirectories(path.join(directory, entry.name), depth + 1),
    );
}

export function resolveStandaloneDir(
  rootDir: string,
  packageName?: string,
): string {
  const standaloneRoot = path.resolve(rootDir, ".next", "standalone");
  const named = packageName
    ? path.join(standaloneRoot, packageName)
    : undefined;

  if (named && fs.existsSync(path.join(named, "server.js"))) return named;
  if (fs.existsSync(path.join(standaloneRoot, "server.js"))) {
    return standaloneRoot;
  }

  const matches = findServerDirectories(standaloneRoot);
  if (matches.length === 1) return matches[0];
  throw new Error(
    `Expected one Next.js standalone server under ${standaloneRoot}, found ${matches.length}`,
  );
}
