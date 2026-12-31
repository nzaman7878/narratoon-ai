# Narratoon AI · Local database and media lifecycle

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Records

Use Mongoose with explicit schema versions. IDs are opaque strings, dates UTC, durations integer milliseconds, checksums SHA-256 of stored bytes. Scope every lookup by project. Store binaries on disk. A question mark marks optional fields.

| Collection | Required fields beyond id and timestamps | Indexes |
| --- | --- | --- |
| preferences | lastLanguage?, lastCaptionScript?, lastVoiceId?, disclosureVersion?, mediaRoot | singleton |
| projects | title, notes, draftId, draftVersion, language?, captionScript?, approvedRevisionId?, lastGoodRenderId?, latestApprovedExportId?, activeJobId?, deletingAt?, command? | updatedAt descending |
| drafts | projectId, version, parentRevisionId?, mode, plan, voice, recordingRefs, manualTiming, unresolved | unique projectId + id + version |
| revisions | projectId, number, parentRevisionId?, plan, language, captionScript, voice, mix, pins, inputHash, storyApprovalId, approvedAt, kind | unique projectId + number |
| jobs | projectId, operationKey, requestHash, kind, revisionId?, draftRef?, state, stage, attempt, workerId?, token?, leaseUntil?, heartbeatAt?, checkpoints, error?, cancelledAt?, resultRef? | unique projectId + operationKey, state + leaseUntil + createdAt |
| assets | projectId, revisionId?, sceneId?, type, relativePath, source, rights, version, inputHash, checksum, bytes, durationMs?, retention | projectId + type + inputHash |
| renders | projectId, revisionId, jobId, manifestId, assetId, checksum, profile, validation, availability | unique jobId, projectId + createdAt |
| exports | projectId, renderId, checksum, approvedAt, availability | unique projectId + renderId |

Embed ordered scenes and extension sound cues in the [plan](SCENE-SCHEMA.md). Embed asset IDs in revision pins. Record preset, resolved model, style and voice ID or per-scene recording IDs. Keep measured timing as a manifest asset. A draft may lack language before selection. Revisions require a valid pair. A story approval references itself. A visual or display variant references the original approved story. Derive superseded status from the latest story pointer, leaving snapshots immutable.

## Project admission protocol

Support a local standalone database. Use a single atomic project update as the commit point for each change to project pointers. Avoid assuming atomic writes across collections.

1. Save immutable draft candidates under fresh IDs. Compare project draftId and draftVersion and require no deletion flag. On match point to the candidate and increment version. A losing tab keeps its candidate for review and receives a conflict. Only confirm Saved after acknowledgement.
2. For generation check the operation key first. If already recorded return its result or reject a changed request hash. Reserve a job ID, revision number and compact pending command on the project using the expected draft pointer and an empty active slot. Include frozen input references, approval time and key. A second submission sees the reservation.
3. Idempotently materialize the revision and job with the reserved IDs. Finalize the pointer and clear the pending command. Workers claim only finalized reservations. Before accepting new commands replay interrupted reservations, including those created before an HTTP response was sent.
4. Use the same reservation pattern for publication and approval. Fence publication by the current project claim token, active job and absence of cancellation or deletion. Commit a pointer to verified immutable output, then reconcile job status and clear the slot. Read only committed records. Never promote a preview to latestApprovedExportId without a separate approval command.

## Claims and recovery

Keep authoritative lease fields on the project alongside activeJobId and mirror them in jobs. Proposed starting values are 10 s heartbeat and 60 s lease. Use database time. Claim or reclaim with an atomic match on job ID and empty or expired lease, rotating the token. A pending publication must reconcile before reclaim. Every checkpoint records stage, input hash, artifact IDs and checksums. Recheck the lease before committing references. Lost owners can leave temporary files only.

Waiting for quota and needs review retain the slot without a running lease. Release on cancellation, failure or completion. Retry requires a free slot or the same paused job. Replacing input cancels the paused operation and reserves a fresh one. Invalidate the token before stopping child processes.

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
