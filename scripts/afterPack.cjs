const fs = require("node:fs");
const path = require("node:path");

function findServerDirectories(directory, depth = 0) {
  if (depth > 5 || !fs.existsSync(directory)) return [];
  if (fs.existsSync(path.join(directory, "server.js"))) return [directory];

  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && entry.name !== "node_modules",
    )
    .flatMap((entry) =>
      findServerDirectories(path.join(directory, entry.name), depth + 1),
    );
}

async function defaultExport(context) {
  const projectDir = context.packager.projectDir;
  const resourcesDir = context.packager.getResourcesDir(context.appOutDir);
  const source = path.join(projectDir, ".next", "standalone");
  const destination = path.join(resourcesDir, ".next", "standalone");

  if (!fs.existsSync(source)) {
    throw new Error(`Missing Next.js standalone build: ${source}`);
  }

  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true });

  const servers = findServerDirectories(destination);
  if (servers.length !== 1) {
    throw new Error(
      `Expected one standalone server in ${destination}, found ${servers.length}`,
    );
  }

  const serverRoot = servers[0];
  const copies = [
    [path.join(projectDir, "public"), path.join(serverRoot, "public")],
    [
      path.join(projectDir, ".next", "static"),
      path.join(serverRoot, ".next", "static"),
    ],
  ];

  for (const [copySource, copyDestination] of copies) {
    if (!fs.existsSync(copySource)) continue;
    fs.rmSync(copyDestination, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(copyDestination), { recursive: true });
    fs.cpSync(copySource, copyDestination, { recursive: true });
  }

  console.log(
    `[afterPack] staged ${path.relative(projectDir, serverRoot)} with public and static assets`,
  );
}

module.exports = { default: defaultExport };
