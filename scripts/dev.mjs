#!/usr/bin/env node
/**
 * `npm run dev`: starts the website (Vite, http://localhost:5173) AND the
 * feedback backend (Flask, http://127.0.0.1:8000) in one terminal.
 *
 * The first time, it also sets the backend up for you:
 *   1. makes a Python virtual environment in venv/
 *   2. installs backend/src/requirements.txt into it (again whenever that file changes)
 *   3. fills a new feedback.db with the sample data (backend/tests/seed.py)
 *
 * Works on Mac, Linux and Windows, and needs only Node and Python 3.
 * No npm packages, so it runs before `npm install` has finished.
 * Press Ctrl+C once to stop both.
 */

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IS_WINDOWS = process.platform === "win32";
const VENV = path.join(ROOT, "venv");
const VENV_PYTHON = IS_WINDOWS ? path.join(VENV, "Scripts", "python.exe") : path.join(VENV, "bin", "python");
const REQUIREMENTS = path.join(ROOT, "backend", "src", "requirements.txt");
const REQUIREMENTS_STAMP = path.join(VENV, ".requirements-hash");
const DATABASE = path.join(ROOT, "feedback.db");
const BACKEND_PORT = 8000;

const color = (code) => (text) => (process.stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text);
const blue = color(34);
const green = color(32);
const yellow = color(33);
const dim = color(2);

const say = (text) => console.log(`${dim("[dev]")} ${text}`);
const warn = (text) => console.log(`${yellow("[dev]")} ${text}`);

// -- PYTHON SETUP -------------------------------------------------------------

/** Finds a Python 3.9+ on this computer, as [command, ...args], or null. */
function findPython() {
  const candidates = IS_WINDOWS ? [["py", "-3"], ["python"], ["python3"]] : [["python3"], ["python"]];
  for (const [cmd, ...args] of candidates) {
    const check = spawnSync(cmd, [...args, "-c", "import sys; print(sys.version_info >= (3, 9))"], {
      encoding: "utf8",
    });
    if (check.status === 0 && check.stdout.trim() === "True") return [cmd, ...args];
  }
  return null;
}

function run(cmd, args, label) {
  const result = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${label} failed`);
}

/**
 * Makes venv/ and installs the backend's packages, skipping whatever is
 * already done. Returns false if the backend can't run on this computer.
 */
function setUpBackend() {
  if (!existsSync(VENV_PYTHON)) {
    const python = findPython();
    if (!python) {
      warn("Python 3 isn't installed, so only the website will start.");
      warn("Install it from https://www.python.org/downloads/ and run `npm run dev` again.");
      return false;
    }
    say("First run: making a Python environment in venv/ ...");
    const [cmd, ...args] = python;
    run(cmd, [...args, "-m", "venv", VENV], "Making venv/");
  }

  const wanted = createHash("sha256").update(readFileSync(REQUIREMENTS)).digest("hex");
  const installed = existsSync(REQUIREMENTS_STAMP) ? readFileSync(REQUIREMENTS_STAMP, "utf8").trim() : "";
  if (wanted !== installed) {
    say("Installing the backend's Python packages (only when requirements.txt changes) ...");
    run(VENV_PYTHON, ["-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", REQUIREMENTS], "pip install");
    writeFileSync(REQUIREMENTS_STAMP, wanted + "\n");
  }
  return true;
}

function ensureNodeModules() {
  if (existsSync(path.join(ROOT, "node_modules", "vite"))) return;
  say("Installing the website's npm packages ...");
  run(IS_WINDOWS ? "npm.cmd" : "npm", ["install"], "npm install");
}

// -- PROCESSES ----------------------------------------------------------------

/** True if something is already listening on the port (say, a backend started by hand). */
function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portInUse(port)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const children = [];

/** Starts a long-running process and prefixes each line of its output. */
function start(label, cmd, args, env = {}) {
  const child = spawn(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    // No keyboard input: a detached process reading the terminal would be paused by it
    stdio: ["ignore", "pipe", "pipe"],
    // Own process group on Mac/Linux, so stopping it also stops Flask's reloader child
    detached: !IS_WINDOWS,
  });
  const prefix = (stream, out) => {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) out.write(`${label} ${line}\n`);
    });
  };
  prefix(child.stdout, process.stdout);
  prefix(child.stderr, process.stderr);
  children.push(child);
  return child;
}

let stopping = false;
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      if (IS_WINDOWS) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-child.pid, "SIGTERM");
    } catch {
      // already gone
    }
  }
  setTimeout(() => process.exit(code), 200);
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

// -- MAIN ---------------------------------------------------------------------

async function main() {
  ensureNodeModules();

  const web = start(blue("[web]"), process.execPath, [path.join(ROOT, "node_modules", "vite", "bin", "vite.js")]);
  web.on("exit", (code) => stopAll(code ?? 0));

  if (await portInUse(BACKEND_PORT)) {
    say(`A backend is already running on port ${BACKEND_PORT}, so it won't start a second one.`);
    return;
  }

  let ready = false;
  try {
    ready = setUpBackend();
  } catch (error) {
    warn(`${error.message}. Only the website is running, so /dashboard will say it couldn't load.`);
    return;
  }
  if (!ready) return;

  const isNewDatabase = !existsSync(DATABASE);
  const api = start(green("[api]"), VENV_PYTHON, [path.join("backend", "src", "app.py")], { PYTHONUNBUFFERED: "1" });
  api.on("exit", (code) => {
    if (!stopping) warn(`The backend stopped (exit code ${code}). The website is still running.`);
  });

  if (isNewDatabase) {
    if (await waitForPort(BACKEND_PORT, 20000)) {
      say("New database: adding the sample data ...");
      spawnSync(VENV_PYTHON, [path.join("backend", "tests", "seed.py")], { cwd: ROOT, stdio: "inherit" });
    } else {
      warn("The backend didn't start in time, so the sample data wasn't added.");
    }
  }
  say(`Ready: ${blue("http://localhost:5173")}  (dashboard password: ${process.env.DASHBOARD_PASSWORD ? "your DASHBOARD_PASSWORD" : "sightshare"}). Ctrl+C stops both.`);
}

main().catch((error) => {
  console.error(error);
  stopAll(1);
});
