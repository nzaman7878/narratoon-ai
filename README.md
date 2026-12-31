# Narratoon AI

A local workspace for narrated educational videos. Phase 0.1 provides TypeScript tooling and a startup check. The application and renderer are planned.

## Check a clean checkout

Use Node.js 22.19.0 and npm 11.6.0 (tested versions). Run from the repository root. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run check
```

The initial install needs registry access or a populated npm cache. Tests and diagnostics run locally with no configuration file, account or AI key. The check builds TypeScript, verifies the Node.js 22.x baseline (22.19 or newer), creates and removes a temporary directory, and probes local command versions. A build failure, unsupported runtime or unusable temporary directory blocks readiness. Gemini stays disabled regardless of local settings.

Missing commands are advisory for this phase. Install FFmpeg with ffprobe before rendering in 0.2 and MongoDB Community Server before persistence in 2.1. Make their executables available on PATH and rerun the check. A version probe does not establish codec support or database connectivity.

## Development

See the [workspace boundaries](docs/ARCHITECTURE.md), [current status and review steps](docs/IMPLEMENTATION-PLAN.md) and [technical index](docs/README.md). The worker owns the diagnostic CLI. Other workspaces reserve module names until their implementation phases.
