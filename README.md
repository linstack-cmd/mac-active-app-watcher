# mac-active-app-watcher

Watches the currently active macOS application and outputs its name and bundle ID as JSON lines whenever the foreground app changes.

## Requirements

- **macOS** (uses `osascript` with JXA / System Events)
- **Node.js** ≥ 14
- **Accessibility permission** — System Events needs permission to inspect frontmost processes. You may see a macOS prompt on first run; grant it in System Preferences → Privacy & Security → Accessibility.

## Usage

```bash
# Default: poll every 1000ms, print to stdout
npm start

# Custom interval (500ms)
node index.js --interval 500

# Also log to a file (JSONL, appended)
node index.js --out ./activity.jsonl

# Combine options
node index.js --interval 2000 --out /tmp/app-log.jsonl
```

Press **Ctrl+C** to stop (graceful SIGINT shutdown).

## Output Format

Each line is a JSON object printed when the active app changes:

```json
{"timestamp":"2026-03-10T23:50:12.345Z","appName":"Safari","bundleId":"com.apple.Safari"}
{"timestamp":"2026-03-10T23:50:15.678Z","appName":"Terminal","bundleId":"com.apple.Terminal"}
```

Duplicate consecutive apps are suppressed — you only see a line when the frontmost app actually changes.

## How It Works

1. Polls `osascript -l JavaScript` (JXA) at a configurable interval.
2. JXA asks System Events for the frontmost process name and bundle identifier.
3. Compares against the last-seen bundle ID; emits a JSON line only on change.
4. Optionally appends the same line to a JSONL file (`--out`).

## Notes

- **Linux/Windows:** This tool is macOS-only. `osascript` is not available on other platforms.
- **Performance:** JXA via `osascript` spawns a small process each poll. At 1s intervals the overhead is negligible. For sub-100ms polling, consider a native Swift/Obj-C approach instead.
- Zero dependencies — just Node.js and macOS built-ins.
