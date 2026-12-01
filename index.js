#!/usr/bin/env node
/**
 * Cryply launcher for panel hosting.
 *
 * Some Pterodactyl-style panels only let you pick a startup *file* (for example
 * `index.js` or `index.ts`), not a full shell command. Point the panel at this
 * file: it installs dependencies, generates and syncs the Prisma client, builds
 * the TypeScript, registers the slash commands, then runs the bot in the
 * foreground so the panel can supervise it.
 *
 * `bash start.sh` ends up here too — both entry points behave the same.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);

const log = (...parts) => console.log("[cryply]", ...parts);
const fail = (message) => {
  log(message);
  process.exit(1);
};
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const localBin = (name) => {
  const file = path.join(root, "node_modules", ".bin", name);
  return existsSync(file) ? file : null;
};

function run(label, file, args, optional = false) {
  log(label);
  const result = spawnSync(file, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) {
    if (optional) return 1;
    fail(`${label.replace(/\.\.\.$/, "")} could not start: ${result.error.message}`);
  }
  if (result.status !== 0 && !optional) {
    fail(`${label.replace(/\.\.\.$/, "")} failed (exit ${result.status})`);
  }
  return result.status ?? 1;
}

/** Runs a local CLI (node_modules/.bin/*) through the current Node binary. */
function runBin(label, name, args, optional = false) {
  const bin = localBin(name);
  if (!bin) fail(`${name} is not installed — delete node_modules and restart so dependencies reinstall.`);
  return run(label, process.execPath, [bin, ...args], optional);
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 20) {
  fail(`Node ${process.versions.node} is too old — Cryply needs Node 20+. Change the image in Software/Startup.`);
}
if (!existsSync("package.json")) {
  fail(`package.json not found in ${root} — upload the repository into the server root.`);
}
if (!existsSync(".env")) {
  fail(".env is missing — copy .env.example to .env and fill in the required values.");
}
log(`Node ${process.versions.node}`);

if (!existsSync("node_modules")) {
  // Panels usually set NODE_ENV=production; tsc and tsx live in devDependencies.
  run("Installing dependencies (first run only)...", npm, [
    "install",
    "--include=dev",
    "--no-audit",
    "--no-fund",
  ]);
}

// Panels are usually configured by copying .env.example, which points at the
// Docker volume /app/data. On a panel that path does not exist and /app is not
// writable, so Prisma dies with:
//   Creating SQLite database parent directory. Read-only file system (os error 30)
// Detect it and fall back to the server's own directory instead of failing.
// Minimal .env reader so the check works even before dependencies exist.
// Values already present in the environment (panel Variables) win, like dotenv.
for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]] !== undefined) continue;
  let value = match[2].trim();
  if (!/^['"`]/.test(value)) value = value.split(" #")[0].trim();
  value = value.replace(/^(['"`])(.*)\1$/, "$2");
  process.env[match[1]] = value;
}

const databaseUrl = process.env.DATABASE_URL ?? "";
if (databaseUrl.startsWith("file:")) {
  const dbPath = databaseUrl.slice("file:".length).split("?")[0];
  const absolute = path.isAbsolute(dbPath) ? dbPath : path.resolve(root, dbPath);
  let directory = path.dirname(absolute);
  while (!existsSync(directory) && directory !== path.dirname(directory)) {
    directory = path.dirname(directory);
  }
  let writable = true;
  try {
    accessSync(directory, constants.W_OK);
  } catch {
    writable = false;
  }
  if (!writable) {
    const fallback = path.join(root, "cryply.db");
    log(
      `DATABASE_URL is ${databaseUrl}, but ${directory} is not writable here (that is the Docker path).`,
    );
    log(`Falling back to file:${fallback} for this run.`);
    log(`Make it permanent: set DATABASE_URL=file:${fallback} in .env`);
    process.env.DATABASE_URL = `file:${fallback}`;
  }
}

if (!existsSync(path.join("node_modules", ".prisma", "client"))) {
  runBin("Generating Prisma client...", "prisma", ["generate"]);
}

runBin("Syncing database schema...", "prisma", ["db", "push", "--skip-generate"]);

const newestSource = Math.max(
  0,
  ...readdirSync("src", { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".ts"))
    .map((file) => statSync(path.join("src", file)).mtimeMs),
);

const distEntry = path.join("dist", "index.js");
if (!existsSync(distEntry) || statSync(distEntry).mtimeMs < newestSource) {
  // tsc exits non-zero on the one known type error but still emits the build.
  run("Building TypeScript...", npm, ["run", "build"], true);
  if (!existsSync(distEntry)) fail("Build failed — dist/index.js was not produced.");
}

runBin("Registering slash commands...", "tsx", ["scripts/deploy-commands.ts"], true);

log("Starting Cryply...");
const child = spawn(process.execPath, [distEntry], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
