# Narratoon AI · Local database and media lifecycle

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Phase 2.1 implementation

[Storage startup](../packages/storage/src/index.ts) opens a direct loopback connection with buffering disabled. It pings the server, creates missing collections and indexes without dropping existing indexes, then reads or initializes the singleton media root. Server-side callers close the returned connection when finished. Keep database records, driver errors and preference paths out of browser responses and logs.

[Repositories](../packages/storage/src/repositories.ts) create a draft before publishing the project pointer. Saves preserve each candidate under a new ID and update the pointer only when both the expected ID and version match a live project. A conflict leaves the candidate accessible by project and candidate ID. Reopening follows the committed pointer. The queue below manages job admission and recovery. Cache cleanup requires explicit confirmation.

[Media storage](../packages/storage/src/media.ts) accepts project-local paths in the layout below. A cache entry includes a filename under the hash directory. Writes use exclusive temporary files and publish via a same-volume hard link to prevent overwrites. Reads reject unsafe components, links, unexpected file identities and checksum mismatches. Use a private, trusted local directory with owner-only access. The project repository binds asset reads to the requested project and asset ID.

## Records

Use Mongoose with explicit schema versions. IDs are opaque strings, dates UTC, durations integer milliseconds, checksums SHA-256 of stored bytes. Scope every lookup by project. Store binaries on disk. A question mark marks optional fields.

| Collection | Required fields beyond id and timestamps | Indexes |
| --- | --- | --- |
| preferences | lastLanguage?, lastCaptionScript?, lastVoiceId?, disclosureVersion?, mediaRoot | singleton |
| providerDecisions | channel ID, model, UTC check time, unbilled, free input, free output and access flags | latest local operator decision per channel |
| providerStatus | worker owner, text and speech eligibility flags, updatedAt | local singleton, ignored after 30 seconds |
| projects | title, notes, draftId, draftVersion, language?, captionScript?, approvedRevisionId?, lastGoodRenderId?, latestApprovedExportId?, activeJobId?, deletingAt?, command? | updatedAt descending |
| drafts | projectId, version, parentRevisionId?, mode, plan, voice, recordingRefs, clips, manualTiming, unresolved | unique projectId + id + version |
| revisions | projectId, number, parentRevisionId?, plan, language, captionScript, voice, mix, pins, inputHash, storyApprovalId, approvedAt, kind | unique projectId + number |
| jobs | projectId, operationKey, requestHash, kind, revisionId?, draftRef?, state, stage, attempt, workerId?, token?, leaseUntil?, heartbeatAt?, checkpoints, error?, cancelledAt?, resultRef? | unique projectId + operationKey, state + leaseUntil + createdAt |
| assets | projectId, revisionId?, sceneId?, type, relativePath, source, rights, version, inputHash, checksum, bytes, durationMs?, retention | projectId + type + inputHash |
| renders | projectId, revisionId, jobId, manifestId, assetId, checksum, profile, validation, availability | unique jobId, projectId + createdAt |
| exports | projectId, renderId, checksum, approvedAt, availability | unique projectId + renderId |

Draft clips bind scene IDs to recording assets and hold editable phrase boundaries. Recording assets include sample count, format and measured duration. The server derives ordered recording references and confirmed worker timing when saving clips.

Embed ordered scenes and extension sound cues in the [plan](SCENE-SCHEMA.md). Embed asset IDs in revision pins. Record preset, resolved model, style and voice ID or per-scene recording IDs. Keep measured timing as a manifest asset. A draft may lack language before selection. Revisions require a valid pair. A story approval references itself. A visual or display variant references the original approved story. Derive superseded status from the latest story pointer, leaving snapshots immutable.

## Phase 2.3 durable queue

The [queue](../packages/storage/src/queue.ts) commits each transition by comparing the project serial and any required draft or worker ownership conditions. A pending command reserves its immutable IDs and mirrored data. Reconciliation uses those IDs and a monotonically increasing serial to avoid reverting newer jobs. Library startup, polling and incoming job commands reconcile pending writes. MongoDB standalone deployments do not need multi-document transactions.

The project records the active job, claim owner, database-time heartbeat, expiry, queue eligibility and next eligible time. The jobs collection stores operation receipts, stage, retry count and checkpoint references. Receipts have a unique project and key index. A worker renews a 60-second lease every 10 seconds. A reclaim rotates ownership. Cancellation clears the authoritative lease before the old worker observes the change. Lost attempts can leave unreferenced private files but cannot change the last good render pointer.

The [pipeline](../apps/worker/src/pipeline.ts) verifies the revision pins and clip checksums, then reuses only a contiguous sequence of valid artifacts for the same input hash. It stages each attempt separately and shares verified scene cache entries within the project. The rendering child validates the MP4 before the worker saves the master and manifest. The final fenced commit creates a render and advances the last good render pointer. It leaves export approval unchanged.

Phase 2.9 reserves an export approval in the project command slot using the current serial, approved revision, last good render and an idle project. Reconciliation inserts the immutable export once and advances latestApprovedExportId before clearing the command. Recovery can replay the same reservation. Earlier approvals retain their own IDs and checksums. No additional video copy is created.

Transient failures use persisted retry counts and a delay of at least one then two seconds, increased for a longer supplied delay. After two retries the job fails. Daily quota signals pause for a manual retry. The local worker does not call remote providers. Provider-specific error classification is deferred to AI integration.

## Project admission protocol

Support a local standalone database. Use a single atomic project update as the commit point for each change to project pointers. Avoid assuming atomic writes across collections.

1. Save immutable draft candidates under fresh IDs. Compare project draftId and draftVersion and require no deletion flag. On match point to the candidate and increment version. A losing tab keeps its candidate for review and receives a conflict. Only confirm Saved after acknowledgement.
2. For generation check the operation key first. If already recorded return its result or reject a changed request hash. Reserve a job ID, revision number and compact pending command on the project using the expected draft pointer and an empty active slot. Include frozen input references, approval time and key. A second submission sees the reservation.
3. Idempotently materialize the revision and job with the reserved IDs. Finalize the pointer and clear the pending command. Workers claim only finalized reservations. Before accepting new commands replay interrupted reservations, including those created before an HTTP response was sent.
4. Use the same reservation pattern for publication and approval. Fence publication by the current project claim token, active job and absence of cancellation or deletion. Commit a pointer to verified immutable output, then reconcile job status and clear the slot. Read only committed records. Never promote a preview to latestApprovedExportId without a separate approval command.

## Claims and recovery

Keep authoritative lease fields on the project alongside activeJobId and mirror them in jobs. Proposed starting values are 10 s heartbeat and 60 s lease. Use database time. Claim or reclaim with an atomic match on job ID and empty or expired lease, rotating the token. A pending publication must reconcile before reclaim. Every checkpoint records stage, input hash, artifact IDs and checksums. Recheck the lease before committing references. Lost owners can leave temporary files only.

Waiting for quota and needs review retain the slot without a running lease. Release on cancellation, failure or completion. Retry requires a free slot or the same paused job. Replacing input cancels the paused operation and reserves a fresh one. Invalidate the token before stopping child processes.

## Phase 3.1 provider state

Provider reports and decisions contain no credentials and are outside project backups. Eligibility is advisory in the UI. The worker uses its current configuration and the persisted draft mode at dispatch. A disclosure preference records acknowledgement only. A request must have matching action-specific consent.

## Phase 2.10 maintenance

A short project reservation protects cache clearing from concurrent generation or deletion. Only single-link segment files and scratch copies in completed job attempts count toward reclaimable bytes. Original recordings, checkpoints, manifests and masters remain protected. Space estimates are checked before worker staging and again during assembly.

Local .narratoon archives contain a version marker, metadata length, SHA-256 digest of the inventory, JSON metadata and ordered binary blobs. Each blob carries a length and checksum in the inventory. The backup uses project-scoped records and referenced media. Preferences, filesystem paths, leases, live jobs and cache are excluded. The local backups directory is independent of project folders.

Restore assigns new IDs, rewrites references and reconstructs completed render records without live claims. It checks each stored blob and decodes restored MP4s before inserting the library entry. A failed restore removes its staging records and media when possible. A process interruption can leave unpublished staging files or records.

## Disk layout and recovery

```text
<root>/projects/<projectId>/
  originals/<assetId>
  revisions/<revisionId>/manifests/
  revisions/<revisionId>/masters/<renderId>.mp4
  cache/<type>/<inputHash>/
  work/<jobId>/<attemptToken>/
```

Write temporary files on the destination volume, close and validate them, then rename to unique immutable paths. Sweep unreferenced attempts only after checking live leases, pending commands and checkpoints. Cache clearing preserves original media, pins, timings and approved files. Show reclaimable bytes first.

Backup pins a consistent project snapshot plus referenced blobs, rights and a versioned checksum inventory. Exclude credentials, leases and temporary files. Reject unsafe paths, unsupported versions, missing or corrupt entries on restore. Stage under a new project ID, remap references, verify playback and publish the new library entry last. Confirm deletion, mark deleting, revoke claims, wait for handles, then remove only unshared project-owned files and records. Resume interrupted cleanup at startup. Downloaded copies stay outside this lifecycle.
