# Narratoon AI

A local workspace for narrated educational videos. Build a storyboard, time local recordings and generate a video on your computer.

## Project library

Install dependencies with `npm ci` at the root after updating to Phase 2.4. Follow [local storage setup](#local-storage) and start MongoDB. Use separate terminals at the repository root.

1. Run `npm run api` and wait for the local listening message.
2. Run `npm run web` and open [Your videos](http://127.0.0.1:4318). Use this exact address so the same-origin checks match.

3. For generation, run `npm run worker` after the API build finishes.

The web server proxies requests to the local API. The empty library offers a blank video and the internet example. Both save a project immediately. The library uses schematic portrait covers. Storage shows available space. Use Storage to manage disk space and backups.

### Optional AI safeguards

New projects start in Manual mode. Selecting AI-assisted preserves the current text. Live text planning requires an eligible worker and explicit consent. Live narration requires separate speech eligibility, a listened-to preset and explicit approval. No API key is needed to use manual mode.

For a local simulation, start the API with `npm run api -- --mock-providers` in place of the usual API command. Use a disposable idea with synthetic text. Choose AI-assisted, enter a title and topic, select a language and wait for Saved. Run the normal worker alongside the API. Choose Suggest ideas or Simulate storyboard. Separate note paragraphs with blank lines and select which ones to share. Check the proposed scenes and choose Keep changes to open the editable storyboard or Discard to retain the idea. Continue manually keeps your text. Choose Local demo and Preview voice to hear an eSpeak simulation. This exercises the local workflow without evaluating a Gemini voice.

For narration, select AI-assisted and either write scenes yourself or keep a proposed storyboard. Choose a narrator, save any pronunciation hints and select Create narration. Approve the spoken text, then use the clips and listen to each scene. Fill in missing marks and confirm timing before approving the video. If a voice is unavailable, choose a different narrator or use your own WAV or MP3 recordings. See [speech setup](docs/AI-PIPELINE.md#speech-setup).

The simulated storyboard uses eight scenes in English, Hindi or Hinglish. Try `Water cycle` with mixed captions, `Photosynthesis` in Hindi or `How the internet works` in any mode. The [built-in lessons](apps/worker/src/demo-lessons.ts) use fixed examples. Other topics get a practice outline. The simulator does not research topics or turn selected notes into verified facts. The approved recording determines the final duration. Edited drafts still need timing confirmation.

Try `Make an interactive 3D map` for a request to use a diagram, `science` for clarification, `conflicting` in a selected note for a source question, `[repair once]` as the topic for a corrected response or `[invalid twice]` to leave the idea editable after a failed repair. Restart the API normally to disable simulations.

[Worker eligibility](docs/AI-PIPELINE.md#worker-eligibility) explains the separate text and speech flags. Keep credentials private to the worker. Setup displays eligibility independently from live availability.

### Manual Idea editor

Create a video or open an unfinished manual idea. Enter a title, optionally add context, audience and reference notes, then choose English, Hindi or Hinglish. Hinglish starts in Roman script and also offers Mixed. The portrait uses a fixed example sentence. The editor uses local services only.

Edits save after a second of inactivity. Keep the page open until it says Saved. Over-limit text stays in the editor for correction. If a save fails, reconnect the local service and retry. If another tab changed the project, copy your edits before reloading the saved version.

**Start manually** saves the draft, remembers the language and caption script for new projects, and opens a blank storyboard. Use Edit idea to return while it is empty. Recording is the only narrator choice in manual mode.

### Change language

In Storyboard, save your edits and choose **Change language**. In Preview, the same control starts from the story used to render that video. Choose English, Hindi or Hinglish. Select **Translate manually** to edit locally, or request a proposal in assisted mode with an eligible worker. Compare the text, captions and labels with the originals. Check names and quantities, then confirm **Create translated draft**. Cancel leaves your saved story unchanged.

A new language needs new audio. Select a compatible narrator and approve the translated narration, or attach new recordings. Open **Version history** to restore the original as another draft with its clips and timing. Previously approved downloads remain available.

For Hinglish, keep the language selected and switch **Roman** or **Mixed**. Only caption text is editable. **Save caption draft** retains the spoken text, voice, audio and phrase marks. Check the new captions before rendering another video. The mock translator can switch the built-in Hinglish lesson captions between Roman and mixed scripts. For language changes it recognizes a few examples such as Water, Sun and Light, plus the router sample sentence. Edit other fields manually.

### Correct a preview and regenerate

In Preview, select a scene and choose **Correct captions, timing or labels**. Listen to a phrase, edit the displayed caption or label, or adjust the phrase start and end in milliseconds from the start of the scene. Confirm changed timing after listening. For a meaning change, choose **Use these words for narration** and replace the scene audio before rendering. Timing for the replacement is set separately.

**Save corrected draft** starts from the video being viewed. The current draft remains in version history. Return to Storyboard to check the result. Confirm that display-only edits preserve meaning before using the existing approval. Changes to spoken content require new approval. No correction or rendering action requests speech automatically.

Use **Generate updated preview** or **Approve & generate video**. Expand **Render report** to see which scene videos and timings were reused. Audio comparisons refer to the preceding available render. Cache cleanup or a version change can cause more rebuilding. Open **Version history** to compare renders. Each new master needs its own export approval. The earlier approved download stays available.

### Conversational revisions

Open a structurally complete storyboard, or pause a preview on the scene you want to change. Choose **Revise**. Select one scene or **Whole story**. The request text stays in this browser tab while you work. If generation is active, wait for it to finish before submitting.

Local commands work without a provider. Try `Make the labels larger`, `label "Water" to "Rain"`, `caption "old" to "new"` or `narration "old" to "new"`. For the whole story, try `move scene 3 to 1`. With eligible assisted planning, select Gemini for broader requests such as adapting the explanation for a younger audience.

Review each original and proposed value. **Discard** keeps the saved version. **Keep changes** creates another draft. Proposals from Preview start from that video’s frozen story, so any newer draft edits remain in history. A change from another tab blocks applying an older proposal. Reopen the current story before requesting changes again.

Use **Restore preceding draft** after keeping changes in this tab, or open **Version history**. Edited speech needs new audio for the affected scenes. Unchanged recordings stay linked. Visual changes can reuse a matching story approval. Every newly rendered video requires export approval.

### Storyboard editor

Choose **Add first scene** and select Hook, Labeled diagram, Process flow or Takeaway. Enter the purpose and estimated duration. Write speech in phrases. The caption follows speech until you edit its display text separately. Pronunciation hints apply to spoken words. Open Full narration to read the whole script.

Select a visual in the schematic or Visual plan. Use Replace asset to search compatible local artwork, then set labels, size, position and motion. A process flow can connect two revealed objects or move a packet between them. The portrait is a schematic.

Move scenes with the arrows or drag the desktop thumbnails. Undo removal recovers the last removed scene in this session. After a save, open Review issues to find incomplete fields or broken links. Version history lists storyboard drafts and approved stories. Restoring writes a new draft and preserves the source.

If another tab saves first, Compare shows both drafts. Keep local copy downloads a private JSON file containing the plan, notes, recording references and phrase marks. It excludes media and is for reference only. Reload saved version opens the latest saved project. The conflicting snapshot remains in storyboard history. Edits made after the failed save exist only in the open tab until copied.

### Recordings and phrase timing

In a scene, use **Browse files** or drop one WAV or MP3 into Scene recording. Keep it under 32 MB and at most 90 seconds. The local API needs FFmpeg. The editor shows a scene-based filename and the measured duration. Replace starts fresh timing. Remove detaches the clip from this scene. Earlier drafts retain the original. Reordering follows scene IDs, and duplicates start without audio.

Play the complete clip, seek on the waveform or use its arrow keys. Select a phrase and tap start and end during playback. With a button focused in the recording panel, **S** marks the start and **E** marks the end and selects the next phrase. You can also enter milliseconds directly. Select a motion cue to seek to its anchor. The schematic follows the playhead. The rendered preview comes later.

Autosave keeps unfinished marks. Correct linked errors and use **Confirm timing** after listening. Wait for both Timing confirmed and Saved. Replacing audio or changing speech, phrase structure, pronunciation or motion requires a fresh confirmation. Display-only caption edits preserve the times. Marking is manual. No remote speech or alignment provider is contacted.

### Approval and generation

Wait for Saved, resolve story issues and confirm every recording. Choose **Approve & generate video** to freeze the saved story. The Preview step shows local worker progress. Keep the computer awake. Close the tab or return to the library and open the project to reconnect. After a worker restart the previous lease may take up to 60 seconds to expire.

**Edit a new draft** keeps the approved input unchanged. From the storyboard, Preview returns to the saved job. Cancelling keeps the storyboard and any earlier approved export. For a paused job, continuing manually cancels that job so a corrected draft can be approved. Retry reuses the approved revision. A duration warning links to the longest recordings. Aim for 60–90 seconds.

### Preview and export

A completed generation opens the full-resolution player. Jump between scenes or seek on the timeline. Check the burned-in captions, speech and timing adjustments. **Revise** starts from the story used by this preview. **Storyboard** opens the current draft. **Approve for export** selects the validated master and opens Export without rendering again. Draft files cannot be approved.

Use **Download MP4** to save the exact approved bytes. Expand the SHA-256 checksum to compare with a local file. From the library project menu, open the last preview or the approved export. Version history provides access to earlier approvals. **Back to edit** restores the selected story as a new draft after confirmation.

If a file is missing or changed, download is blocked. Choose **Restore backup** to recover a separate project, or use **Rebuild and review** to open a new draft and generate a replacement. Review the replacement before approving it. Earlier exports remain separate.

### Storage and backups

Open **Storage** in the library. Setup checks the local services, renderer and fonts. Diagnostics summarizes the selected project's latest generation. The worker estimates space from narration frames, audio copies and a safety margin. If blocked, choose **Review storage** and **Recheck space** before retrying the job.

**Clear cache** shows the reclaimable size for an idle project before confirmation. It removes reusable video segments and completed render scratch copies. Keep originals, timings, pinned assets and masters in the private project folder. Cache cleanup leaves these and external downloads intact.

1. Open **Backups**, select an idle project and choose **Create local backup**. Wait for verification. Use **Save a copy** to keep the archive on a separate drive.
2. Choose **Inspect backup** for a local archive or **Browse backup** to copy an external archive into the media root's backups folder. Use only trusted files. Checksums detect damage but do not authenticate the creator.
3. Confirm the inventory and choose **Restore as new project**. Wait for media checks to finish, then open the restored copy. The original project stays separate. Invalid backups cannot replace it.

Archives contain private text and recordings and are unencrypted. Protect them like the original media. Deleting a project does not erase independent backups. The current format supports up to 32 MiB of metadata and 512 MiB per file. To move folders, configure a fresh private media root and a separate local database, then import the backup. Setup provides instructions for this migration.

Use disposable projects for manual deletion. Confirming Delete project revokes active work and schedules permanent removal of that project's records and private folder. A worker lease can delay removal by up to 60 seconds. The API resumes pending cleanup on restart. Retry a blocked cleanup after restoring access to the media folder. Copies downloaded outside the project folder stay on disk.

### Local recovery simulations

With the mock API running, start the worker with `npm run worker -- --simulate-speech=daily`. Use a disposable assisted storyboard with at least three distinct, uncached scenes and the Local demo narrator. The simulation pauses before synthesizing scene three. Use **Leave paused** to return to the library, then reopen the project and choose **Retry now**. Use **Cancel** to release the project and edit instead.

Replace `daily` with `rate` for a five-second delay, `outage` for two automatic retries followed by a manual pause, `unknown` for an uncertain result, `rejected` for a terminal refusal or `late` for a ten-second window to cancel. Use `--simulate-provider=` with the same values to include text and samples. These flags affect mock operations only. Restart the worker without the flags to disable simulation.

## Check a clean checkout

Use Node.js 22.19.0 and npm 11.6.0 (tested versions). Run from the repository root. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run check
```

The initial install needs registry access or a populated npm cache. Tests and diagnostics run locally with no configuration file, account or AI key. The check builds TypeScript, verifies the Node.js 22.x baseline (22.19 or newer), creates and removes a temporary directory, and probes local command versions. A build failure, unsupported runtime or unusable temporary directory blocks readiness. Gemini stays disabled regardless of local settings.

Missing commands are advisory for the workspace check. Windows x64 uses the FFmpeg and ffprobe binaries included with Remotion. Other platforms require both commands on PATH for the sample. MongoDB Community Server is needed for the local storage command. Make their executables available on PATH and rerun the check. A version probe does not establish codec support or database connectivity.

## Phase 0.2 router sample

Use the setup above and a local Chrome installation (tested on Windows x64 in the standard Program Files location). The sample also checks common Edge, Chromium and macOS Chrome paths. Run from the repository root.

```sh
npm run sample
```

This builds a synthetic Hinglish WAV fixture in two phrases with local eSpeak NG, uses bundled Manrope and React/SVG in Remotion, then adds 48 kHz mono AAC to H.264. It needs no Gemini key. The voice is a timing aid. Each run uses a fresh ignored `renders/router-*/` directory. Open the printed `router.mp4` path. Intermediate audio, video and browser bundles remain local. Delete that run directory when finished.

For a private timed recording, put a WAV at `recordings/router.wav` and run `npm run sample -- --recorded`. Use a 3.4–3.5 second recording matching the cues below. Short tails are padded with silence. No stretching or automatic alignment occurs. Missing, silent or out-of-range recordings should fail without a synthetic fallback. Keep recordings and outputs out of Git.

Check the 1080 × 1920, 30 fps clip in a frame-stepping player. Count from zero. The caption “Router aapki request” appears on frames 3–44. At 45 (1.5 s) the server and packet appear and the caption switches to “server tak bhejta hai.” The packet reaches the server on 101. At 102 (3.4 s) both packet and caption disappear. The devices remain until the 105-frame clip ends. Check that the final word is audible.

## Phase 0.3 phone playback benchmark

Use the same checkout, dependencies and browser as above. Run these commands separately from the repository root. On Windows use `npm.cmd` if necessary.

```sh
npm run benchmark -- --preview
npm run benchmark
```

The preview command renders one 540 × 960 PNG per version at frame 405, including setup and audio preparation in the reported latency. The full command renders five 64-second MP4 files sequentially under one new ignored `renders/internet-*/` directory. Allow several minutes per file. Keep the computer awake. Rendering uses two browser workers, software graphics and software H.264 with BT.709 color. Each MP4 is checked with ffprobe and decoded through FFmpeg.

| File | Purpose |
| --- | --- |
| `cold.mp4` | First English render of the process |
| `en.mp4` | Repeat English render for warm timing |
| `hi.mp4` | Hindi with Devanagari captions |
| `roman.mp4` | Hinglish with Roman captions |
| `mixed.mp4` | Same Hinglish recording with mixed-script captions |

### Timing and recordings

The [fixture](packages/visuals/src/internet.ts) has eight scenes of eight seconds each. Each scene has three 80-frame phrases. The manual caption window is frames 3 through 75 within each phrase, counting from zero. Local detection measures the first and last active 10 ms windows in each known slot. It needs clean speech with quiet gaps. It cannot identify words or correct a misplaced phrase. If detection fails, check the recording or use `npm run benchmark -- --manual` to bypass detection. This uses the fixed windows even if a speaker stops early.

By default eSpeak NG creates synthetic test speech locally. Pronunciation overrides spell out DNS and IP, and Hinglish uses a separate phonetic script. To use your own timed WAV recordings, supply exactly 64 seconds each in `recordings/en.wav`, `recordings/hi.wav` and `recordings/roman.wav`. Run `npm run benchmark -- --recorded`. Combine with `--manual` or `--preview` as needed. A missing recording fails the trial. No provider account is needed. Never commit recordings, generated files or raw reports.

### How to review

On a phone in portrait orientation, play the four language versions locally. Check the name Maya and the number two at the start, DNS and IP at 8–16 seconds, the middle request and reply at 32–48 seconds and the final word before 64 seconds. Check for cropped text, broken characters, lag above 200 ms and missing audio. Compare the two Hinglish versions for unchanged speech. Report the version and time of any issue.

For each full render, the matching local JSON records milliseconds to first frame, export and completed verification. Timing starts before audio preparation and excludes TypeScript compilation. Cold means the first run in a new process. Warm repeats the same work without clearing OS caches. Both rebuild the bundle. The offsets are detected start and end minus the manual positions in frames. Positive values are later. First-frame latency includes browser startup.

Peak measurements sample the Node worker RSS, whole-system memory in use and growth of the render directory once per second when the event loop is free. Worker RSS excludes child processes. Disk growth includes the bundle, temporary browser data and output. Brief peaks may be missed. These are observations on one machine. Remove only the specific ignored run directory after review.

## Phase 1.1 scene approval

After the root install, run `npm run check:scene` from the repository root. No browser, recording or database is required for this check. It reads the [router fixtures](packages/contracts/fixtures), validates v1, migrates the synthetic v0 copy and checks the packet starts at frame 45. It then tests six invalid copies in memory. Expected output includes the following lines.

```text
Blocked duplicate DUPLICATE_ID scenes[0].objects[1].id
Blocked remove-p2 BROKEN_ANCHOR scenes[0].animations[1].anchorPhraseId
Blocked remove-p2 BROKEN_ANCHOR scenes[0].animations[2].anchorPhraseId
```

An exit code of zero means the valid fixtures passed and all the broken variants were rejected. Run `npm test` to also verify that the sample command exits before creating any render files for invalid plans. The [contract notes](docs/SCENE-SCHEMA.md) describe the approval and timing checks.

## Development

See the [workspace boundaries](docs/ARCHITECTURE.md), [current status and review steps](docs/IMPLEMENTATION-PLAN.md) and [technical index](docs/README.md). The worker owns the diagnostic CLI. Other workspaces reserve module names until their implementation phases.

## Offline motion specimens

After installing dependencies, run `npm run specimens` from the repository root. Open the printed local `renders/specimens-.../index.html` file offline. Each Internet and plant example opens on its final frame. Select Play or drag the slider to see each reveal, connection and movement. The gallery uses synthetic phrase timing without audio. The adjacent `registry.json` records scene inputs, version pins and SHA-256 hashes of the rendered glyph markup.

Run `npm run specimens -- --missing` to simulate missing sunlight artwork. This stops before export and proposes a shape labeled Sunlight. To accept that replacement for this example, run `npm run specimens -- --missing --accept-shape`. This creates a separate gallery. Keep generated files local.

## Local scene timing

Use the existing workspace prerequisites, including FFmpeg and a local Chrome or Edge browser. From the repository root, place one clean clip in `recordings/speech.wav` or `recordings/speech.mp3` (up to 90 seconds). The default plan is the [two-phrase router example](packages/contracts/fixtures/router.v1.json). To use your own v1 plan, save it as `recordings/plan.json`. For another scene, append `--scene=2` to the commands after the npm separator.

1. Run `npm run timing -- --mark` and open the printed local `mark.html` file. Play the clip and tap Start and End for each phrase, or type milliseconds. You can also fill in the adjacent `marks.json` template and set `confirmed` to true after listening. For word anchors, confirm each phrase fallback explicitly.
2. Save the confirmed file as `recordings/marks.json`. Run `npm run timing -- --manual`. Correct any reported field errors and rerun. Keep phrase intervals in order, inside the clip and at least one rounded frame long.
3. A successful run writes a private `renders/timing-.../timeline.json` with phrase and event frames, version pins, padding and caption lines. This is a single-scene timeline. See local video assembly below for multi-scene output.

For optional automatic timing, use a local Python 3 environment with NumPy and faster-whisper 1.x importable by `python -I`. Put a complete compatible multilingual CTranslate2 model including its tokenizer in `private/model/`. Run `npm run timing`. The adapter uses CPU int8 and offline mode. Missing or uncertain alignment stops timeline generation and offers manual marking. No language model is bundled or validated in this phase.

Keep the clip, marks, generated HTML (which embeds audio) and timeline private. Use the ignored local folders above.

## Local video assembly

Use a v1 `recordings/plan.json` and one numbered folder per scene in plan order, starting at `recordings/1/`. Keep all recordings, generated marks, timelines and runs private. After initial setup the timeline scene ID identifies the folder. New scenes default to their order number or the original single-clip layout if no numbered folder exists.

1. Put exactly one `speech.wav` or `speech.mp3` in each numbered folder. For scene 1 run `npm run timing -- --scene=1 --mark`, save confirmed marks as `recordings/1/marks.json`, then run `npm run timing -- --scene=1 --manual`. Alternatively use local alignment with `npm run timing -- --scene=1`.
2. Copy the resulting `timeline.json` from the printed run folder to `recordings/1/timeline.json`. Repeat for each scene using its order number. Regenerate timings after changing speech, animation anchors or registry pins.
3. Optionally add `recordings/pacing.json` with one entry per scene. For a two-scene example, `[{"afterMs":300,"transitionMs":100},{"afterMs":500}]` adds a pause and a fixed silent boundary after the first scene, then a final hold. Omitted fields default to zero. Omit the file for cuts without planned gaps. No transition follows the final scene.
4. Run `npm run assemble`. To disable automatic adjustments use `npm run assemble -- --no-adjust`. If bundled media tools lack concat or codec support, install full FFmpeg and ffprobe on PATH and append `--system-media` after the npm separator to both timing and assembly commands.
5. Open the printed `renders/assembly-.../` folder. The schedule records global starts and adjustments in frames. Only `master.mp4` is the validated local output. An interrupted or rejected candidate is ineligible. Run `npm run assemble -- --verify assembly-XXXXXX` with the actual folder name to compare file length and SHA-256 with `master.json`.

The worker can adjust existing pauses and the final hold by up to seven frames each and 60 frames total. It never trims narration. If the result cannot fit 1,800 through 2,700 frames inclusive, revise the pauses or narration. Listen through joins and the last word. Audio energy checks cannot establish intelligibility or transcript accuracy.

## Local render cache

`npm run assemble` automatically uses `renders/segment-cache-v1/`. Keep this folder and all assembly reports private. Each run still measures captions, assembles audio and validates a new master.

**Upgrading from Phase 1.4** requires fresh template pins. Version 1.2 removes the position number from video headings so moving a scene can reuse the same frames. For each older timeline, rerun the timing command for that scene and replace its `timeline.json` in the original folder. Existing confirmed marks can be reused when the speech, clip and animation revision match. Keep a local backup of old timelines if needed.

- Open `cache-report.json` in the printed assembly folder. Each entry records its position, type, frame count, input key, output checksum and status. A hit reused verified bytes, a miss rendered new footage and a rebuilt entry replaced an unusable copy.
- A label edit changes that scene and its dependent holds or transitions. An unchanged scene keeps its local key even when its global start moves. The audio section records source clip hashes separately.
- To reorder existing scenes, move the scene entries and update their one-based `order` values in `recordings/plan.json`. Keep each scene ID and numbered recording folder intact. Adjust the position-based `pacing.json` if a pause should move with a scene. Keep just one active timeline per scene ID.
- Cuts remain the default. Positive `transitionMs` values that round to at least one frame add a silent crossfade. A pause or final hold freezes the outgoing visual without captions. Changing their lengths leaves speech footage reusable.

## Local storage

Install the updated workspace dependencies with `npm ci`. Start a local standalone MongoDB Community Server. For a disposable library, copy the root `.env.example` to an ignored `.env` only if you do not already have one. Choose a fresh local database and an empty private directory. The storage command reads process settings first, then local settings and finally the root template.

- `MONGODB_URI` selects one loopback MongoDB server and a database name. Optional authentication supports an authSource query parameter. The local account needs collection and index creation privileges.
- `MEDIA_ROOT` selects a directory on a local filesystem with hard links. Use a private directory outside the checkout or an ignored media, data or private directory at its root. Restrict access to your OS account. Do not use a public folder, symlink or junction.

Run `npm run storage` from the repository root. On first use it creates missing collections, indexes, a singleton preference record and the media directory. It checks saved draft references, free space, browser availability, font files, bundled artwork and a synthetic H.264/AAC encode and decode. The codec probe uses temporary files. A rendering prerequisite can fail while the library remains accessible.

For a manual restart check, `npm run storage -- create` saves one blank project each time it runs. Run `npm run storage` again to reopen committed drafts and report the count. Use a disposable database for this. The command does not print project text, file paths or credentials.

An existing library stays bound to its original media root. Restore that folder if it goes missing. Changing the setting alone does not migrate files. The earlier rendering commands still use their local prototype folders. HTTP access and job integration follow in later phases.

## Local HTTP API

With the updated dependencies installed and [local storage](#local-storage) configured, run `npm run api` from the repository root. This builds the workspace and starts Express on `http://127.0.0.1:4317/api/v1`. Use a disposable local library for manual checks. Stop the server with Ctrl+C.

1. Use a local HTTP client to GET `/bootstrap` under that base address. Keep the returned session token in memory. Exclude request history, tokens, recordings and response bodies from logs or shared evidence.
2. For writes, send the matching Origin and the bootstrap token in `X-Session-Token`. For each POST action supply a new `Idempotency-Key`. Reuse it only to retry the same request. Use JSON except for audio uploads.
3. POST `/projects` with `{"title":"Local example","mode":"manual"}`. GET `/projects/{id}` to retrieve its draft and quoted ETag.
4. PUT `/projects/{id}/draft` with that ETag in `If-Match` and a body such as `{"plan":{"schemaVersion":1},"notes":"First edit","voice":{}}`. Keep the new ETag after a successful save. A stale save should return 412 with the current pointer and a preserved candidate. Keep unsaved text until the conflict is resolved.

See [API scope and limits](docs/API-SPECIFICATION.md#phase-22-scope) for recording uploads, pagination, revisions and retry behavior. Start the web interface and generation worker separately when needed.

## Local generation worker

Use the [local API](#local-http-api) with a disposable project and a separate terminal for `npm run worker`. The worker handles one job at a time. Start it after the API build finishes. For a single poll use `npm run worker -- --once`. To restart without rebuilding use `node dist/apps/worker/src/worker.js`.

1. Prepare a complete supported scene plan. Upload one recording per scene through the project's assets endpoint. For each exact clip and scene use [manual timing](#local-scene-timing) to save confirmed marks. Keep the same scene IDs, spoken words and animations.
2. PUT the full draft with the plan, notes, voice, `recordingRefs` in scene order and `manualTiming` keyed by scene ID. Each timing value is the parsed contents of the corresponding confirmed marks file. The current worker expects local narration and uses cuts with the standard duration limits.
3. POST to the project's `/generations` endpoint with the saved draft ID, draft version and story approval. Include its quoted ETag, a new operation key and the usual write headers. Poll `/jobs/{jobId}` under the same project. Reuse that key only for the identical submission. See the [job contract](docs/API-SPECIFICATION.md#phase-23-generation-jobs).
4. To stop work, POST an empty JSON object to `/jobs/{jobId}/cancel` with a fresh operation key. Use `/retry` for unchanged retryable inputs. If input needs editing, cancel the paused job, save corrections and submit a new generation. A completed render still needs separate export approval.

For manual interruption checks, start with no other worker and use `npm run worker -- --stop-after=ALIGNING`. The worker stops after saving that new checkpoint, leaving the claim to expire. Restart normally and allow up to 60 seconds from the last heartbeat for reclamation. Other checkpoint choices are PREPARING, CREATING_NARRATION, RENDERING and VALIDATING. The switch does not stop on previously verified checkpoints. All working media, cache entries and job evidence must stay private.
