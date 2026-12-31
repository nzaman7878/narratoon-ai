# Narratoon AI · System architecture

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Runtime and responsibility

One workstation runs all services. The MVP works after setup with the network disconnected. Only a deliberately enabled provider adapter can send content off the machine. Atlas, Cloudinary, accounts, publishing and billing are outside V1.

```mermaid
flowchart LR
  B[Browser] --> N[Next.js on loopback]
  N -->|same origin /api/v1| E[Express]
  E --> M[(Local MongoDB)]
  E -->|imports and verified reads| D[(Private media root)]
  W[Node worker] -->|claim and checkpoint| M
  W --> D
  W --> A[Optional local aligner]
  W --> R[Remotion browser]
  W --> F[FFmpeg and ffprobe]
  W -. approved requests only .-> G[Gemini adapters]
```

| Proposed module | Owns | Boundary |
| --- | --- | --- |
| apps/web | Library, four steps, unsaved edit buffer, player | Uses [HTTP contracts](API-SPECIFICATION.md) only |
| apps/api | Input validation, version checks, commands, imports, media streaming | Returns job IDs before heavy work |
| apps/worker | Provider calls, stage scheduling, child processes, recovery | One claimed job at a time initially |
| packages/contracts | Zod validators, language pairs, error codes, revision diff | No I/O or secrets |
| packages/visuals | Registry, layout, React/SVG templates, timeline math | Same versions in schematic and render |
| packages/storage | Mongoose repositories, manifest checks, private file operations | Only API and worker import it |
| packages/providers | Text, speech, local alignment adapters | Worker only, simulated adapters in tests |

## A render from start to finish

1. Flush the draft with its saved version. On conflict keep both copies. Resolve templates, asset versions and voice or recording references. Validate the complete [scene plan](SCENE-SCHEMA.md).
2. Commit the immutable input and operation identity together using the [project admission protocol](DATABASE-SCHEMA.md). Return the durable job ID. A later edit forks a draft. Closing a browser tab never signals cancellation.
3. Preflight disk, dependencies and the requested mode. Reuse verified clips, synthesize approved words or decode imports. Run alignment before starting the renderer to bound peak memory. Pause for manual timing if necessary.
4. Assemble a frame manifest, render changed scenes, mix, encode and validate. Temporary artifacts belong to a specific attempt. Only a current lease holder can publish a verified manifest. The browser fetches persisted progress on return.
5. Stream the checked full-size render for review. The creator approves a specific render ID and checksum. Download reads that same file. A newer draft, failed job or unapproved preview leaves the prior download intact.

## Local setup and operating limits

Choose a writable private media root and a local MongoDB URI. Install the rendering browser, bundled assets, fonts and FFmpeg tools before offline use. Probe write access, free space, database indexes, font coverage, sample decode and encode at startup. Show each failed check with a repair action. Keep the library readable when optional speech or alignment is absent. Block writes when MongoDB is down and retain the local edit buffer.

Bind UI and API to loopback. Proxy the API through the UI origin. Restrict Host and Origin to configured local addresses, require a per-session request token for writes and serve media by project-scoped IDs. Resolve canonical paths under the private root, reject escapes and links outside it. Spawn tools with fixed argument arrays. Disable network access in render pages. Never serve raw model markup.

At shutdown stop claiming jobs, finish or checkpoint the current stage and release ownership. After abrupt exit reclaim expired leases. Keep local logs to job/revision IDs, stage, timings, cache counts, retry and error codes. Exclude text, media, keys and provider bodies.

## Design decisions to validate

Start with a single worker and polling to make restart behavior observable. Benchmark CPU-only export and disk cost before raising concurrency. Keep manual timing available even on systems with an aligner. Validate the [prototype gates](IMPLEMENTATION-PLAN.md) before promising hardware support.
