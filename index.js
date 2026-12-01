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
import { existsSync, readdirSync, statSync } from "node:fs";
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
