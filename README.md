# Narratoon AI

A local workspace for narrated educational videos. Phase 0.2 adds a local single-scene prototype. The application UI is planned.

## Check a clean checkout

Use Node.js 22.19.0 and npm 11.6.0 (tested versions). Run from the repository root. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run check
```

The initial install needs registry access or a populated npm cache. Tests and diagnostics run locally with no configuration file, account or AI key. The check builds TypeScript, verifies the Node.js 22.x baseline (22.19 or newer), creates and removes a temporary directory, and probes local command versions. A build failure, unsupported runtime or unusable temporary directory blocks readiness. Gemini stays disabled regardless of local settings.

Missing commands are advisory for the workspace check. Windows x64 uses the FFmpeg and ffprobe binaries included with Remotion. Other platforms require both commands on PATH for the sample. MongoDB Community Server is needed before persistence in 2.1. Make their executables available on PATH and rerun the check. A version probe does not establish codec support or database connectivity.

## Phase 0.2 router sample

Use the setup above and a local Chrome installation (tested on Windows x64 in the standard Program Files location). The sample also checks common Edge, Chromium and macOS Chrome paths. Run from the repository root.

```sh
npm run sample
```

This builds a synthetic Hinglish WAV fixture in two phrases with local eSpeak NG, uses bundled Manrope and React/SVG in Remotion, then adds 48 kHz mono AAC to H.264. It needs no Gemini key. The voice is a timing aid. Each run uses a fresh ignored `renders/router-*/` directory. Open the printed `router.mp4` path. Intermediate audio, video and browser bundles remain local. Delete that run directory when finished.

For a private timed recording, put a WAV at `recordings/router.wav` and run `npm run sample -- --recorded`. Use a 3.4–3.5 second recording matching the cues below. Short tails are padded with silence. No stretching or automatic alignment occurs. Missing, silent or out-of-range recordings should fail without a synthetic fallback. Keep recordings and outputs out of Git.

Check the 1080 × 1920, 30 fps clip in a frame-stepping player. Count from zero. The caption “Router aapki request” appears on frames 3–44. At 45 (1.5 s) the server and packet appear and the caption switches to “server tak bhejta hai.” The packet reaches the server on 101. At 102 (3.4 s) both packet and caption disappear. The devices remain until the 105-frame clip ends. Check that the final word is audible.

## Development

See the [workspace boundaries](docs/ARCHITECTURE.md), [current status and review steps](docs/IMPLEMENTATION-PLAN.md) and [technical index](docs/README.md). The worker owns the diagnostic CLI. Other workspaces reserve module names until their implementation phases.
