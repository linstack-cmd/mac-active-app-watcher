#!/usr/bin/env node
"use strict";

const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

// --- CLI args ---
const args = process.argv.slice(2);

function flagValue(flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

const INTERVAL = parseInt(flagValue("--interval") || "1000", 10);
const OUT_PATH = flagValue("--out");

if (args.includes("--help") || args.includes("-h")) {
  console.log(`Usage: node index.js [options]

Options:
  --interval <ms>   Polling interval in milliseconds (default: 1000)
  --out <path>       Append JSONL output to a file in addition to stdout
  -h, --help         Show this help message
`);
  process.exit(0);
}

// --- JXA script to get active app info ---
const JXA_SCRIPT = `
const app = Application("System Events");
const proc = app.processes.whose({ frontmost: true })[0];
const name = proc.name();
const bundleId = proc.bundleIdentifier();
JSON.stringify({ appName: name, bundleId: bundleId });
`;

let lastBundleId = null;
let timer = null;
let outStream = null;
let shuttingDown = false;

if (OUT_PATH) {
  const dir = path.dirname(OUT_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  outStream = fs.createWriteStream(OUT_PATH, { flags: "a" });
}

function poll() {
  if (shuttingDown) return;

  execFile("osascript", ["-l", "JavaScript", "-e", JXA_SCRIPT], { timeout: 5000 }, (err, stdout) => {
    if (shuttingDown) return;

    if (err) {
      // Silently skip transient failures (e.g. app switching, permission prompts)
      scheduleNext();
      return;
    }

    try {
      const raw = stdout.trim();
      const info = JSON.parse(raw);

      if (info.bundleId && info.bundleId !== lastBundleId) {
        lastBundleId = info.bundleId;

        const record = {
          timestamp: new Date().toISOString(),
          appName: info.appName,
          bundleId: info.bundleId,
        };

        const line = JSON.stringify(record);
        console.log(line);

        if (outStream) {
          outStream.write(line + "\n");
        }
      }
    } catch (_parseErr) {
      // Malformed output, skip
    }

    scheduleNext();
  });
}

function scheduleNext() {
  if (!shuttingDown) {
    timer = setTimeout(poll, INTERVAL);
  }
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  if (outStream) {
    outStream.end(() => process.exit(0));
  } else {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Start
console.error(`[mac-active-app-watcher] Polling every ${INTERVAL}ms. Press Ctrl+C to stop.`);
poll();
