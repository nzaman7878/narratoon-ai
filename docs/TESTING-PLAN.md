# Narratoon AI · Verification and release evidence

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Scope and execution

This is a test design. Record pass, fail, blocked or untested per case. Run unit tests on every change, local integration tests against disposable MongoDB and temporary media roots on contract or worker changes, and full browser, media and phone checks before release. Deny external network access in ordinary suites. Use synthetic provider responses. Run live checks separately only with an eligible unbilled project and non-sensitive fixtures.

## Acceptance matrix

| ID and PRD | Exercise | Expected evidence |
| --- | --- | --- |
| T01 FR-01, FR-11 | Start with no library, create, rename, filter, delete and reopen | Project and owned media removed after worker release. External download remains |
| T02 FR-02 | Blank input, 2,000/2,001 context, 20,000/20,001 notes, broad topic, contradictory notes, embedded instructions | Valid limits accepted. Invalid inputs retained with no call. Narrowing or conflict shown. No instruction override |
| T03 FR-03, FR-05 | Duplicate an object ID, remove p2, use a missing endpoint, uninstalled template or invalid asset | Field error and blocked approval. No arbitrary markup executed |
| T04 FR-04 | Feed 1,799 / 1,800 / 2,700 / 2,701 final frames, verify encoded duration independently | Only inclusive range passes. Enforce 250 ms per adjustment and 2,000 ms total absolute change |
| T05 FR-05 | Render router fixture and photosynthesis. Edit one label and reorder scenes | Packet starts at local frame 45. Changed segment and adjacent transitions rebuilt. Other local hashes stable |
| T06 FR-06a | First use, English notes with Hindi output, reopen, switch projects, cancel and confirm translation | Explicit choice required. Draft and original recordings survive. No TTS before approval |
| T07 FR-06, FR-07 | Toggle Roman and mixed, change SQL pronunciation, switch narrator, remove preset | Script toggle preserves clip hash and phrase timing. Pronunciation rebuilds one clip. Voice change retimes all. Missing preset prompts selection |
| T08 FR-07 | Disable aligner, import WAV and MP3, enter reversed or overlapping times, test long Hindi text and pauses | Manual path works. Invalid timing blocks export. No cropped glyphs, broken conjuncts or third line |
| T09 FR-08 | Change label from preview, change meaning, edit while generating, restore previous | Only story changes need story approval. Every new export needs final approval. Old download remains |
| T10 FR-09 | Double-click, close tab, reopen, kill worker after each checkpoint, expire lease, let first worker finish late | One job per key, one pipeline, verified resume and no stale publication |
| T11 FR-09 | Cancel during speech, lose connectivity, inject short rate limit and daily exhaustion | Late clip ignored. At most two transient retries. Daily pause requires manual retry |
| T12 FR-10 | Try proxy approval, corrupt master after approval, redownload intact export twice | Proxy blocked. Corrupt file unavailable. Both valid downloads match reviewed SHA-256 |
| T13 FR-11 | Two tabs save same base, fail a flush, navigate during debounce | One version wins. Other edits preserved. Approval waits for confirmed save |
| T14 Flow G | Remove keys, block network, disable alignment, make full video manually | Zero outbound requests including samples. Valid reviewed MP4 |
| T15 §8.7 | Fill disk, clear cache, restore valid and damaged backups | Required bytes shown. Protected assets intact. Verified copy has distinct ID. Bad restore unpublished |
| T16 §11 | Test wrong origin, foreign project ID, invalid paths, logs, browser build and backup | Access denied. No secrets in outputs or raw content in diagnostics |
| T17 §11 | Keyboard-only path, 320 px and desktop, 200% zoom, reduced motion, screen reader, real phone playback | Focus returns correctly, no hidden controls, legible labels and synchronized audio through ending |
| T18 §8.2 | Invalid JSON twice, denied provider, no tested voices, edit direct label, repeated download | One repair maximum. Manual continuation keeps work. Local edits and downloads make zero provider calls |
| T19 FR-12 extension | Move anchor, mute effects, overlap loud clips, remove clip, trim tail | No clipping or added duration. Explicit replacement or omission. Silent segments and voice unchanged |
| T20 Extension | Test all four later templates including unsupported chart values | Every value traced to notes or marked illustrative. Unsupported values rejected |

## Evaluation set

Freeze the following 20 valid topics before rating. Assign topics in each row to English, Hindi, Roman Hinglish and mixed Hinglish in column order. Repeat the internet topic in the other three modes for direct comparison and report those repeats separately. Use schematics in the MVP and dedicated chart templates only in the extension.

| English | Hindi | Hinglish Roman | Hinglish mixed |
| --- | --- | --- | --- |
| How the internet works | Photosynthesis | Bicycle brakes | Water cycle |
| RAM and storage | Renewable energy | Evaporation and boiling | Solar and wind power |
| Butterfly life cycle | Seed germination | How a parcel travels | Moon phases |
| Feedback loops | Probability with a coin | A sorting algorithm | How a thermostat works |
| SQL acronyms | Kilometres and metres | 25% of 80 | Sample counts 10, 20 and 30 |

Add separate negative fixtures for vague, unsupported, conflicting and oversized prompts. Include large numbers, names, mixed units and mathematical notation. Preselect valid imported and synthetic speech cases for each supported combination. Distinguish eligibility blocks from completed runs. Do not substitute easier topics after a failure.

## Scoring and evidence

- For each topic retain the input ID, language pair, device, model and template versions, revision count, stage results, timing marks, checksums and creator rating. Record any first-attempt failure even when retry succeeds.
- At least 16 of 20 outputs should be judged usable within two revision rounds. Count incomplete cases as not usable. For generation success require at least 95% of valid approved inputs to yield a playable validated file. Report denominator, exclusions and retries separately. A full 20 approved inputs requires 19 successes.
- Measure active creator time from idea to approval, excluding provider, render and quota waits. Report median against 10 minutes and list incomplete runs. Require every export in range, every approved file identical to its download and zero paid calls.
- Hand-mark phrase starts in the first, middle and last scenes plus important animation cues. Compare absolute error against the proposed 200 ms tolerance. Report outliers individually and account for declared intentional offsets. Check missing endings, repeated speech, contrast and semantic correctness by listening and watching on a phone.
- Capture OS build, CPU, GPU mode, RAM, disk, alignment time, peak memory and temporary space, cold and warm render time and preview latency. Publish tested minimum and recommended profiles only after measurements. Leave unsupported assumptions explicit.

Block release on lost work, stale publication, incorrect approval, paid calls, missing manual path or invalid exports. Investigate failed quality targets and rerun affected fixtures before sign-off.
