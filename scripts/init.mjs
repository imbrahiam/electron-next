import fs from "node:fs";

const name = process.argv[2];
if (!name || !/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
  throw new Error("Usage: bun run init -- my-desktop-app");
}

const title = name
  .split(/[-_]+/)
  .map((part) => part[0].toUpperCase() + part.slice(1))
  .join(" ");
const appId = `com.example.${name.replace(/[^a-z0-9]/g, "")}`;

const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
packageJson.name = name;
packageJson.description = `${title} — Next.js and Electron desktop app`;
packageJson.author = `${title} contributors`;
delete packageJson.repository;
fs.writeFileSync("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);

let builder = fs.readFileSync("electron-builder.yml", "utf8");
builder = builder.replace(/^appId:.*$/m, `appId: ${appId}`);
builder = builder.replace(/^productName:.*$/m, `productName: ${title}`);
fs.writeFileSync("electron-builder.yml", builder);

console.log(
  `Initialized ${title}. Replace appId "${appId}", author, and repository metadata before release.`,
);
