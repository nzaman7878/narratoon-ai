# Narratoon AI · Local HTTP API

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Phase 2.2 scope

The [local server](../apps/api/src/server.ts) listens on `127.0.0.1:4317` with the prefix `/api/v1`. The current origin is `http://127.0.0.1:4317`. Use this exact host and origin. Reads can omit Origin. All writes require it. Bootstrap returns `sessionToken` for the write header. Sessions expire after eight hours, restart or eviction beyond 256 active sessions. No cross-origin access is enabled.

This phase covers library and editor routes below except deletion jobs. Generation commands are described below. Local maintenance routes are documented below. The catalog includes installed visuals and available language-specific presets. Samples are project-scoped. Bootstrap exposes storage startup status and local adapter flags. It makes no provider calls.

- Use `application/json` for write bodies up to 2 MiB. Disclosure version 3 distinguishes provider and operation. A saved disclosure preference alone cannot authorize a request. An optional language and caption script must form a supported pair. Set both on the plan or in the draft request. Include plan, notes and voice on each draft PUT. Optional fields are recordingRefs, manualTiming and unresolved. The server preserves draft mode and parent revision.
- A missing draft precondition returns 428. A stale PUT returns 412 with `error.current`, `error.candidate` and the current ETag. Both drafts remain stored. Reload before resolving edits. Restoring a revision uses an empty object, a fresh POST key and the current draft ETag. It creates a new draft without changing the approved snapshot.
- Project lists accept a case-insensitive title filter. Pass nextCursor as cursor. Page sizes default to 25 with a maximum of 100. Revision lists use the same cursor convention.
- POST assets as multipart fields `file` and `role` with role `recording`. The request limit is 32 MiB including multipart overhead. Audio must decode locally as non-silent WAV or MP3 up to 90 seconds. Original filenames are discarded. GET supports a single byte range. Extension effects remain deferred.
- Successful POST responses and in-flight requests share a bounded, process-local replay map for up to 1,024 keys. A different path, payload or draft precondition with the same key returns 409. After a restart or eviction, reconcile the library before retrying. The generation commands below use database-backed receipts independently of this map.

## Phase 2.4 library integration

The Next.js web origin is `http://127.0.0.1:4318`. Its same-origin route accepts the local web host, checks write origins and forwards only the required headers to the fixed loopback API. Keep the bootstrap session value in memory. GET `/library/status` returns available bytes and pending deletion summaries without filesystem paths.

Project creation accepts an optional topic to seed the example draft objective. Project summaries include generation and approved version numbers when available. Downloads require a project-scoped approval, an available master and matching checksums.

### Phase 2.7 recording and timing

Use the existing multipart asset POST with `role=recording` and `file`. Limit the entire request to 32 MiB. Local FFmpeg decodes the clip at 48 kHz mono with a 90-second ceiling. The response includes format, asset ID, checksum and measured milliseconds. GET P/assets/{asset}/audition reads the verified original and returns a PCM WAV for playback and waveform data. The original asset endpoint is unchanged.

A storyboard PUT can supply `clips` instead of recordingRefs and manualTiming. Each entry carries sceneId, assetId, format, durationMs, confirmed, reviewedPhraseFallbacks and ordered phrases with id, startMs and endMs. Missing marks use null. The server scopes assets to the project, derives recording order from the scene list and uses stored measurements. A malformed attachment fails the write. A timing error preserves the draft as unconfirmed and returns `timingIssues` with scene, field and code. Confirmed worker marks include the checksum and spoken revision. GET project and storyboard history include clip edits. Replacing a clip leaves previously stored originals available for history.

### Phase 2.6 storyboard editing

For a storyboard PUT include `storyboard: {previousTitle}` alongside plan, notes and voice. The title must match the last loaded project title for the conditional pointer update. Provide a language pair, title and scenes array. Incomplete scenes can be saved. The resulting pointer includes structural issue codes and field paths. GET project returns these under `draft.issues`. This validation creates no approval, revision or job. Catalog assets include their local artwork glyph.

| Project route | Behavior |
| --- | --- |
| GET P/storyboards | Paginated draft metadata for snapshots containing scenes, including empty storyboards and stale candidates. A draft number may repeat. Use the ID to identify a snapshot. |
| GET P/storyboards/{snapshot} | Read the selected project's stored plan and notes for comparison. |
| POST P/storyboards/{snapshot}/restore | Send `previousTitle`, the current If-Match and a fresh idempotency key. Copy the chosen snapshot into a new draft. Preserve recording references, timing and parent revision. A concurrent change returns 412. |

The approved story list and approved revision restore routes remain separate. Restoring a version leaves the original and any approved export intact.

### Phase 2.5 manual ideas

The web client copies the last confirmed language pair from bootstrap only when creating a new project. An Idea draft PUT may include `idea: {previousTitle, start}` alongside the usual fields. Send `voice.source` as `recording`. The project title and draft pointer change together only if the previous title and draft ETag still match. Incomplete ideas use the library title “Untitled video”. The title limit is 200 characters, context 2,000 and notes 20,000.

Starting requires a nonblank title and supported language pair. It saves an empty scenes array and updates the local language preference. A successful draft response with `preferenceSaved: false` means the project saved but the default could not be updated. An absent scenes field represents an idea still being edited. The manual editor does not submit provider requests.

DELETE a project with a matching `confirmProjectId` in its JSON body. A 202 response contains a cleanup ID. Follow pending cleanup via library status. The project is hidden immediately, ownership is revoked and cleanup waits for any previous lease. The API retries interrupted cleanup on startup. A blocked cleanup requires a repeated confirmed request. Only the matching private project directory and scoped database records are removed.

## Transport

Base path `/api/v1` on the UI origin. JSON in UTF-8 unless specified. Use opaque IDs, UTC ISO timestamps and integer milliseconds. Obtain a session token from bootstrap and send X-Session-Token on writes. Reject unknown origins and invalid tokens with 403. Never return local paths, credentials or raw provider responses.

In the tables P means `/projects/{projectId}`. POST commands use Idempotency-Key generated once per user action. Replay the original response for the same key, target and body. Return 409 KEY_REUSED on a different payload. Check replay before stale-version checks. Draft mutations and draft-based commands require If-Match containing the quoted draft ETag, for example "d_1:7". Missing precondition returns 428, stale returns 412 with the current pointer. Preserve the local edit.

## Library and editor

| Method and path | Input | Success |
| --- | --- | --- |
| GET /bootstrap | none | 200 token, defaults, local checks, disclosure version, adapter availability, registry version |
| GET /catalog | language, template optional | 200 installed templates, assets, tested voices and local samples |
| GET /projects | filter, cursor, limit | 200 items, nextCursor. Include separate job, draft and export summaries |
| POST /projects | title, mode manual or assisted, optional language pair | 201 project, empty draft and ETag |
| GET P | none | 200 project, draft, ETag, active job, last render and approved export |
| PATCH P | title | 200 renamed project |
| DELETE P | confirmed project ID | 202 deletion job after revocation |
| PUT P/draft | full editable draft including language, captionScript, plan, notes and voice | 200 new draft pointer and ETag |
| GET P/revisions | cursor | 200 history with approval lineage |
| POST P/revisions/{id}/restore | current ETag | 201 child draft, new ETag |
| POST P/assets | multipart file and role recording or extension effect | 201 validated asset ID, checksum, duration |
| GET P/assets/{id} | authorized project asset | 200 or 206 playable media |
| POST /preferences/disclosure | accepted version | 200 recorded choice |

## Phase 4.3 preview corrections and regeneration

GET P/renders/{render} includes scene phrase text, local millisecond marks and non-path labels, preview history and a sanitized reuse report when available. Status hit means verified scene footage was reused, miss means it was rendered and rebuilt means a cache entry failed verification. Per-scene timing and audio comparisons may be absent on older masters. GET P/revisions supplies renderId for available previews.

POST P/renders/{render}/corrections takes the current draft If-Match, idempotency key and session header. Submit the render checksum, sceneId, ordered labels (id and label), ordered phrases (id, spokenText, displayText, startMs and endMs), confirmedTiming and replaceSpeech. The server checks IDs against the frozen source and validates the resulting story and timing. Timing edits require confirmation. A speech edit detaches that scene’s clip and cannot also set timing for the replacement. The response is a new draft pointer. No provider request or export approval is made.

GET P and storyboard PUT return storyApprovalId when a saved version is eligible for reuse. If confirmDisplay is true the creator must confirm the same meaning before submitting a variant with displayOnly true. The queue compares the frozen story and recording references again. Structural and spoken changes require story approval.

## Phase 4.2 conversational revisions

POST P/plans accepts kind revise, provider local or gemini, current disclosure version, draftId, draftVersion, instruction (1–2,000 Unicode code points), optional sceneId and optional revisionId. Use If-Match and a fresh operation key. A preview revision must belong to this project. The local command interpreter runs in the worker without an adapter. Gemini requires an assisted draft and eligible text access.

GET P/jobs/{job} returns the frozen scope and, on completion, a proposalId and review inside result. A clarification has a question and no changes. Otherwise review contains a summary, changed scene IDs and before/after values, updated speech IDs and a story-change flag.

- POST P/jobs/{job}/apply accepts proposalId and the original If-Match. The server revalidates the stored edits against the source, rejects draft or title conflicts and creates a child draft. Client-supplied replacement plans are rejected.
- POST P/jobs/{job}/discard accepts proposalId and retires the proposal without moving the draft pointer. Use the ordinary cancel route during processing.
- Restore the preceding snapshot with the storyboard restore endpoint. Approved exports are independent of draft selection.

## Phase 4.1 language drafts

The source is the current draft or a project-scoped story identified by revisionId. GET P/revisions/{revision}/plan supplies a frozen preview source. The target has language, captionScript and optional revisionId. Allowed combinations are english/latin, hindi/devanagari and hinglish/roman or hinglish/mixed.

- POST P/plans with kind translate, target, draftId, draftVersion, version and provider requests an optional assisted proposal. Use the current If-Match, session and operation key. Poll the job for target and result.values. Project summaries include translationJobId for resuming work.
- POST P/translations with target, previousTitle and the reviewed values array creates a new draft using the same preconditions. The [shared field order](../packages/contracts/src/translation.ts) applies to manual and assisted input. The server rebuilds the draft from the source and validates the fields. A stale pointer returns 412. Ordinary edits cannot switch the language of a populated storyboard.
- Changing language clears voice, recordings, timing and pronunciation hints in the new draft. A Hinglish script change preserves these and replaces displayed captions only. No conversion starts synthesis or changes export approval. Cancelling a proposal uses the normal job cancellation route.

## Phase 3.1 provider safeguards

GET /provider-status and bootstrap expose the disclosure version, manual availability, local simulation flag, text and speech eligibility booleans and live adapter availability. They return no provider credential, account identifier or configured model. Remote planning requires current text eligibility and a non-simulated API. Live speech requires independent eligibility and at least one listened-to preset.

An Idea PUT may include mode in the idea object. Either mode can open an empty storyboard without contacting a provider. Topic and note limits count Unicode code points. Switching modes preserves the editor fields. Existing draft preconditions still apply.

For audio, POST P/plans with kind sample or synthesize, voiceId, approved, draftId, draftVersion, provider and disclosure version. Use the same headers as text planning. Samples require approved false and use fixed text. Synthesis requires approved true, the saved voice ID and a valid assisted storyboard. The worker checks the active job and saved approval before dispatch. Poll GET P/jobs/{job} for result.sample (audition asset ID) or result.clips (unconfirmed scene timings). Accept clips through a conditional storyboard PUT. A speech job never authorizes video generation.

Only an API started with `--mock-providers` accepts POST P/provider-actions. Supply the matching projectId, draftId and draftVersion, operation (storyboard or sample), provider (mock) and version (3 as a string). Use the session and idempotency headers. The server derives content from the saved assisted idea or a fixed sample. A stale pointer, disabled simulation or manual draft returns 409. The response acknowledges a simulation without persisting a real consent or producing generated content. Neither bootstrap nor the disclosure preference endpoint dispatches work.

## Phase 2.10 local maintenance

Use the existing session and operation headers. GET /library/storage reports drive space and grouped project usage. GET /library/setup/{check} accepts database, media, renderer or fonts. GET P/diagnostics returns a limited generation summary. Cache confirmation requires confirmProjectId and the reported reclaimable byte count. A changed size or busy project returns 409. A partial cleanup includes skipped and reclaimedBytes.

POST P/backups with an empty JSON object snapshots an idle project. Poll GET /maintenance/{jobId} for stage, state, result or safe error. Only one maintenance job runs at a time. The latest 128 job statuses live in memory. After an API restart, refresh the library and backup list before retrying. GET /backups lists local archives. POST /backups/{id}/inspect checks the inventory and files. GET /backups/{id}/download verifies before sending the attachment.

POST /backups/import streams a single application/octet-stream archive into local backup storage and returns the verified inventory. POST /restores with backupId creates a separate project after verification. The alternate multipart route accepts a file field up to 128 MiB including overhead. The browser uses streaming import. No client filesystem path is accepted.

## Phase 2.9 preview and export

GET P/renders/{id} returns the frozen story title, revision, version, validation report, filename, preview URL, scene times and hold adjustments from the manifest, approval history and availability. A missing scene index disables scene jumps. Missing or altered media retains the render metadata with available set to false. The inline MP4 route accepts one byte range and verifies the full file before serving any part.

POST P/exports requires the reviewed renderId and checksum plus the normal session and operation headers. The API requires a completed worker job and validated 1080 × 1920 master. It rereads the file and rejects a stale or unverified selection with 409. Missing or damaged media returns 410. Repeated approval of an already approved render returns the original export ID without changing a newer approval.

The attachment endpoint accepts any approved export ID in this project. It verifies the stored master against the approved checksum on every download. The browser also checks the returned bytes before saving. No route substitutes an earlier version automatically.

## Phase 2.8 progress and recovery

Project summaries include latestJobId and latestMatchesDraft for reopening jobs. Prefer activeJob.id while work is in progress. Generation admission requires resolved story issues, one ordered recording per scene and confirmed timing. Incomplete submissions return 422. A retry of an accepted operation with its original key returns the saved response.

Job status adds the frozen title, version, language, script, sceneIds, recordings count, verified checkpoint count and optional retryInMs. A restart rechecks saved checkpoints in order. An optional recovery object carries a code, affected sceneId or measured frames and up to three longest scene IDs with frame counts at 30 fps. Raw provider responses, file paths and recordings stay out of recovery messages. A paused job must be cancelled to release its slot before submitting a corrected draft.

## Phase 2.3 generation jobs

The generation, job status, cancel and retry routes below are implemented for local recordings. Use the header rules above. Store a fresh operation key per POST action. Keys for generation commands are scoped by project. A duplicate generation returns the original accepted job and revision IDs before checking whether the draft pointer has moved. A changed payload, target or action for the same key returns 409. The body draft pointer must match the quoted If-Match header.

The worker uses the frozen plan, version pins, recording asset IDs and confirmed manual marks. A story submission creates an approved revision. A variant must name an approved story in the same project and retain its recording IDs and story content. Visual styling and minor display punctuation may reuse approval. Changed words, narration and order require story approval. A later draft save leaves the running revision unchanged.

Status includes state, stage, attempt, retries, checkpoint count, safe error code, optional retry delay and the final render ID. Cancellation releases ownership before a worker can publish. Cancelling a terminal job reports its state. A paused job holds the project slot. Retry uses the same snapshot and requires a fresh key. Cancel a paused job first to submit changed input. Completed and cancelled jobs cannot restart. Planning jobs use the same status and cancellation endpoints. Disclosure version 3 covers up to two automatic transport retries per request. Provider job status includes attempt, retries, completed scene count, retryInMs, state and a safe error category. QUEUED with TRANSIENT resumes automatically. WAITING_FOR_QUOTA and NEEDS_REVIEW require explicit POST P/jobs/{job}/retry with an empty object and a fresh idempotency key. Reuse that key when reconciling the same retry. The server rejects early retries, changed draft pointers and terminal provider decisions. Cancel before editing a paused draft. A rejected request requires correction and a new action.

POST P/plans accepts kind (brainstorm or storyboard), draftId, draftVersion, provider (mock or gemini), version (disclosure version string) and selected (array of note IDs, empty for brainstorming). Include If-Match, session and idempotency headers. The API requires a saved assisted idea and derives project content from the matching snapshot. Poll the returned jobId. A completed result contains suggestions, question or plan. Keep changes uses the existing conditional storyboard PUT with the original draft pointer. Discard leaves the pointer unchanged.

## Operations

| Method and path | Input | Success |
| --- | --- | --- |
| POST P/plans | kind brainstorm, storyboard, revise, translate or sample, optional sceneId, instruction, target pair or preset | 202 job referencing frozen draft |
| GET P/jobs/{id} | none | 200 state, stage, measured counts, result or recovery |
| POST P/jobs/{id}/apply | proposal ID, current ETag | 201 child draft after base check |
| POST P/generations | draftId, draftVersion, approval, optional storyApprovalId | 202 jobId, revisionId, state |
| POST P/jobs/{id}/cancel | none | 200 cancellation recorded or existing terminal state |
| POST P/jobs/{id}/retry | unchanged input | 202 same job, new attempt |
| GET P/renders/{id} | none | 200 validation, profile, measured duration, checksum, preview URL |
| GET P/renders/{id}/media | optional Range | 200 or 206 verified inline video |
| POST P/exports | renderId, checksum | 201 exportId and download URL after explicit approval |
| GET P/exports/{id}/download | none | 200 approved bytes with attachment filename and Content-Length |
| GET P/storage | none | 200 free, pinned and reclaimable bytes |
| POST P/cache/clear | confirmed scope | 200 reclaimed bytes |
| POST P/backups | snapshot request | 202 backup job |
| POST /restores | backupId or multipart local backup | 202 jobId, new project ID on verified completion |

For restore, expose a temporary project status for polling until verified. Separate maintenance jobs from render admission. All destructive commands check ownership and explicit confirmation. Fetching catalog or bootstrap never generates remote samples.

## Example interaction

After a successful save, submit POST /api/v1/projects/p_1/generations with If-Match "d_1:7" and Idempotency-Key op_810.

```json
{"draftId":"d_1","draftVersion":7,"approval":"story"}
```

```json
{"jobId":"j_8","revisionId":"r_3","state":"QUEUED"}
```

Use approval "variant" with storyApprovalId only when a server diff permits reuse. Require story approval for translations, meaning, order or spoken changes. Require final approval for every new render. Poll GET /api/v1/projects/p_1/jobs/j_8 every two seconds while visible, back off on failure and refresh the project on focus. On reload recover the operation by project ID before submitting again.

Generation states progress through QUEUED, PREPARING, CREATING_NARRATION, ALIGNING, RENDERING, VALIDATING and COMPLETED. WAITING_FOR_QUOTA, NEEDS_REVIEW, FAILED and CANCELLED interrupt the sequence. Planning can skip media stages. Completed planning returns suggestions, a question or a proposal. Completed generation returns renderId. Only completed validated full-size renders can be approved.

## Recoverable errors

```json
{"error":{"code":"BROKEN_ANCHOR","field":"scenes[2].animations[2].to","message":"Choose a destination in scene 3.","retryable":false,"action":"edit_scene"}}
```

| Status | Code | Client behavior |
| --- | --- | --- |
| 404 | UNKNOWN_RESOURCE | Reload project list |
| 409 | PROJECT_BUSY, APPROVAL_REQUIRED, STALE_PROPOSAL | Show active job or review changes |
| 410 | MEDIA_UNAVAILABLE | Restore or reimport, never substitute another revision |
| 413 / 415 | INPUT_TOO_LARGE, INVALID_MEDIA | Keep text or select another file |
| 422 | BROKEN_ANCHOR, LANGUAGE_REQUIRED, INVALID_TIMING | Focus the offending control |
| 503 | LOCAL_SERVICE_DOWN | Keep unsaved text and reconnect |
| 507 | DISK_FULL | Show required and available bytes |

After admission failures belong to job status. Include error code, safe action and retryAfterMs if known. Do not resubmit accepted work on a polling error.
