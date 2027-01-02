# Narratoon AI · Rendering and media validation

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Pipeline

The worker consumes an immutable revision and its pinned registry. Resolve all media locally. Preflight free space using measured temporary bytes per frame × planned frames plus audio, masters and a measured safety margin. Recheck before encoding. Report required and available bytes. Keep the previous master if a write fails.

1. Decode WAV or MP3 imports and synthesized clips into clean PCM. Proposed working format is mono 48 kHz. Preserve original bytes. Reject undecodable, silent, truncated or mismatched clips. Compare transcript coverage and audition uncertain tails before proceeding.
2. Align clean speech locally to [phrase IDs](SCENE-SCHEMA.md). Save reviewed manual edits against the exact clip hash. Release alignment resources before starting a rendering browser.
3. Measure durations from sample counts. Include planned pauses, transition intervals and the final hold. Adjust only existing silent gaps and final hold by at most 250 ms each and 2,000 ms total absolute change. Show adjustments. For a 90.6 s cut, three existing gaps with 200 ms available each could be shortened. Without sufficient silence return NEEDS_REVIEW. Never trim a spoken sample.
4. Render silent scene segments in Remotion using bundled fonts and versioned React/SVG components. Keep boundary transitions separate. MVP defaults to cuts. Where a transition adds time, include exactly one silent interval between adjacent clips.
5. Assemble in scene order. Align decoded stems to the frame manifest, burn captions during scene rendering and encode the complete MP4 with FFmpeg. Retain the silent segments until cache cleanup. Stage the candidate outside the public directory.

## One time base

At 30 fps each frame covers 1,600 samples at 48 kHz. Allocate each speech segment ceil(sampleCount / 1600) frames and pad its tail with silence only. Count this padding in duration validation. Quantize planned silence once and charge any automatic adjustments against the pacing budget. Use integer frames for all subsequent offsets. Check the actual encoded duration independently.

For each local boundary in milliseconds use floor((ms × 30 + 500) / 1000). Convert shared boundaries once. Store [startFrame, endFrame) and reject collapsed, overlapping or out-of-range phrases. Compute globalStart as the sum of preceding segment and boundary frame counts. Resolve an event from its anchor and specified offset before rounding. Reject events outside the scene. Never derive timing from displayed text length.

Example with a 300-frame opening and a 6-frame transition gives a scene offset of 306. A phrase at local frames [45,102) appears at [351,408). At frame 408 the previous caption is absent. A scene reorder changes offsets while retaining valid local timings.

## Layout and caching

Proposed first device test uses a 1080 × 1920 canvas, diagram rectangle x=90–900, y=160–1280 and caption rectangle x=90–900, y=1330–1610. Validate these margins on phones. Await font loading and measure shaped Latin and Devanagari runs. Wrap at word or grapheme-safe boundaries. Reflow labels or request a shorter phrase if two lines cannot fit. Inspect animated bounding boxes across frames, including transition extremes.

Hash canonical local inputs with sorted object keys and ordered arrays. Include renderer, font and asset versions, profile, local durations, resolved events, visual parameters and caption text with timing. Exclude global order, project title and revision ID unless drawn. Verify cached bytes before reuse.

| Edit | Rebuild | Preserve |
| --- | --- | --- |
| Router label | One segment, dependent boundaries and master | All audio, timings and other segments |
| Caption script | Changed caption layouts, segments and master | Spoken clips and alignment |
| Voice or pronunciation | Changed clips, timing, affected visuals, mix and master | Approved source words and independent assets |
| Reorder | Offsets, changed boundaries, mix and master | Valid scene segments and clips |
| SFX or gain | Mix and master | Captioned silent segments and speech |

Extension effects resolve against the approved timeline after alignment. Trim and fade tails within bounds, duck under speech, limit peaks and flag missing anchors. Never extend duration. Missing clips require explicit replacement or omission.

## Revision reuse

The [generation worker](../apps/worker/src/pipeline.ts) looks up a project-local timing checkpoint using the validated manual input, including the exact clip checksum, spoken revision, ordered phrase IDs, boundaries and reviewed fallbacks. It verifies the saved bytes, validates the manifest against the scene and checks the recorded boundaries before reuse. Current version pins are attached to the assembly input. A missing or invalid checkpoint requires fresh decoding and timing validation. The assembly child independently checks the source IDs, decoded samples, clip checksum, pins and frame coverage.

The manifest stores verified timing hits and segment outcomes by current one-based scene position. Audio comparisons use scene ID and recording asset ID against the preceding available render. Reordering therefore keeps valid recordings associated with their scenes. The renderer still measures captions, assembles in final order, mixes the whole audio track and validates the complete new file. No reuse decision carries over export approval.

## Publication gate

Require ffprobe stream metadata, full decode without errors, audible complete narration, matching duration and layout reports. Require H.264 video at constant 30 fps, 1080 × 1920, 1,800–2,700 frames, AAC audio and 60–90 s inclusive. Proposed delivery pixel format is yuv420p. Inspect start, scene joins and ending on phone. Report any missing media, clipping, overlap or unexplained drift.

Publish only through a valid [worker claim](DATABASE-SCHEMA.md). Save file length and checksum. A lower-resolution draft is ineligible for approval. Stream the full master for review, then check the approved hash again on download. If absent or changed, mark unavailable and offer restore or a newly reviewed rebuild.


## Phase 1.4 local worker

[Assembly](../apps/worker/src/assemble.ts) checks each timeline against the plan, clip bytes, decoded sample count, spoken revision and current pins. It recomputes events and measures captions during scene selection. A zero-filled mono track receives each clip at its global start. Speech padding, planned gaps, transition time and the final hold remain silent. Phase 1.5 separates these intervals from speech footage as described below.

[Scheduling](../apps/worker/src/pacing.ts) rounds requested intervals once. It distributes only the necessary correction across eligible intervals, one frame per pass. Seven frames fit within 250 ms. Eight exceed it. The final hold may grow from zero. Added transition time stays fixed. Disabling adjustments still enforces the duration limits.

The initial free-space estimate uses a provisional 1 MiB per frame including cache copies plus PCM and a 256 MiB reserve. Before muxing the worker uses actual segment sizes. [Master validation](../apps/worker/src/master.ts) requires a complete decode, frame timestamps at 30 fps, matching stream and container durations and non-silent marked phrases. The provisional minimum RMS is 32 in signed 16-bit PCM units. Hardware results, quiet speech and encoder padding remain untested.

The worker keeps candidates local and records byte length and SHA-256. An integrity comparison assumes the original local record is trusted. Approval, worker claims and download controls belong to later phases.

## Phase 1.5 segment reuse

The [visual key](../apps/worker/src/visual-key.ts) uses SHA-256 over sorted object keys and ordered arrays. It includes the renderer implementation and versions, font packages, encoding profile, local timing, captions and measured layout, resolved animation frames, template pin and artwork actually used. The key excludes the project title, position, global offset, unrelated catalog entries and audio bytes. Speech is checked independently against the timeline. Version 1.2 removes the order number previously drawn into scene footage.

A hold depends on the outgoing key and frame count. A crossfade depends on both neighboring keys in playback order and its own duration. The boundary draws caption-free endpoint visuals in its own silent interval. The assembler concatenates speech footage, any hold and any transition in that order. No extra frames are added for cuts.

The [cache](../apps/worker/src/segment-cache.ts) copies a candidate into the current run and compares metadata, byte length and SHA-256, then probes the silent video profile, packet count and duration. New entries use temporary files before replacement. Missing or inconsistent pairs trigger fresh rendering. The cache assumes trusted local storage. Final master validation runs independently on every assembly.
