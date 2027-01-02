# Narratoon AI · Implementation and review plan

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · [Stitch handoff](../design/README.md) · [QA matrix](TESTING-PLAN.md)

## Project Status Dashboard

| Field | Current status |
| --- | --- |
| Project | Narratoon AI |
| Current stage | Phase 5.2 fixes delivered, MVP release on hold |
| Progress | 26 of 31 phases accepted (83.9%) |
| Last completed | Phase 5.1 - offline regressions, remaining manual checks deferred |
| Current task | Await creator decision on [Phase 5.2 fixes](#2027-01-02---phase-52-fixes-and-targeted-verification). Reviews paused. |
| Next implementation | Address the quality gaps before release. Phase 6.1 requires separate authorization. |
| Blockers | All 20 topics pass duration preflight. Creator ratings, active time, approved exports, phone checks and live eligibility remain open. |
| Last updated | 2027-01-02 |

Refresh this dashboard when a phase starts and after every phase delivery, fix, requested verification and review, including change requests and acceptance decisions. Update the date and all affected fields alongside the checklist and [review log](#review-log) in the same commit. Count only phases explicitly accepted by the creator. Keep the current task and next implementation separate while review is pending.

The seven numbered headings match the PRD milestones. Each decimal ID is a separate implementation, commit and review. **Stop after every ID.** Approval of one ID does not approve the remaining work in its milestone. Only the creator can accept a phase.

## Before implementation

- Keep the [environment template](../.env.example) in Git and private local settings in ignored `.env`. Record required tools and versions as each becomes necessary. Never commit secrets, private recordings or generated masters.
- Phases 0.1 through 2.3 can proceed without UI approval. Continue Stitch design in parallel. Before each UI phase, the creator must approve the shared D00.01 components and the relevant screens, responsive layouts, errors and recovery states. Review changes before implementing them. Only the creator selects the palette. Exclude green and use the old demo for navigation only.
- Record approved versions, frame IDs and decisions in the [handoff](../design/README.md) before building each UI. Review D01 for 2.4, D02–D03 for 2.5, D04 for 2.6–2.7, D05 for 2.8, D06–D07 for 2.9 and D08 for 2.10. Later UI work requires the affected frames. Reserve D09 for the separately authorized extension.

## One phase at a time

**Public repository check for every phase, fix and review.** Follow the [repository privacy rules](../AGENTS.md). Check staged files before committing and all outgoing commits before pushing. Keep secrets, local environment files and sensitive QA data out of GitHub, including comments, attachments and CI artifacts. Use synthetic fixtures and sanitized results. If a check fails or cannot run, hold publication and report the blocker without revealing any private value.

1. **Start from the accepted base.** Confirm the requested ID, latest approved revision, scope, affected files and relevant tests. Preserve unrelated edits. Create the branch in the commit list below. Mark the row **In progress**. Do not implement neighboring rows.
2. **Check the work.** Review the diff, run applicable automated tests and manually verify what is possible locally. Compare UI changes with approved Stitch frames at desktop and narrow widths. Add each extra check requested by the creator to the review log, run it and report the evidence. Identify exactly what requires the creator’s device, account or judgment.
3. **Update this file and commit together.** Update the phase status and [Project Status Dashboard](#project-status-dashboard). Append a dated record using the template below. Include the code, tests and plan update in the same scoped commit. For every later fix, repeat this step. For a check-only request, commit the new evidence in this plan even if no code changed. Never mark a phase accepted on the creator’s behalf.
4. **Publish a stable review revision.** Inspect staged files, commit and push the phase branch to GitHub. Open or update one review pull request for that ID where available. Share the exact commit link, base-to-head comparison, changed files and test report. If publishing fails, report the local SHA and blocker. Never claim a push or review happened without confirmation.
5. **Pause for manual review.** The creator can inspect the committed files, run QA and review the design in parallel on the same SHA. State what works, what failed, what remains unverified and whether the revision is ready for acceptance. Give exact setup and test steps, including expected and incorrect outcomes. If no setup is needed, say so. Keep the revision stable while the creator reviews it.
6. **Respond to findings.** Mark **Changes requested**, record each issue or additional check, reproduce it and compare actual with expected behavior. Add a regression test where practical. Fix on the same branch, rerun the affected checks, update this plan and push a separate commit such as `fix(render): preserve captions after scene reorder`. Share both the incremental diff and new review SHA. Return to step 5. Never amend away a reviewed commit.
7. **Close only on an explicit decision.** Record the creator’s approval of the latest tested SHA, date and any agreed deferrals. Update the accepted count and commit the acceptance record separately as `docs(plan): record acceptance of phase <ID>`. Keep this commit documentation-only. Merge only when authorized. An accepted phase can remain paused. Start the next ID only when the creator explicitly says to proceed.

## How to read the checks

Each phase inherits the accepted setup from prior phases. Use disposable test data. Supply the exact working directory, tested commands and fixture paths at handoff. The checks below describe future behavior. They are not completed test results.

- **Pass** means observed behavior matches the expected result and all required checks ran. Recommend acceptance and wait.
- **Fail** means a result differs from the expected behavior. Explain the impact, reproduction steps and fix. Recommend holding acceptance.
- **Blocked** means a dependency or required manual check is missing. State what is needed and which evidence is still missing. Mark unrun optional checks **Not run**. Never count either as a pass.

## Phase checklist

### 0 · Feasibility

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 0.1 | Accepted | Set up [workspace modules](ARCHITECTURE.md), pinned dependencies and diagnostics. | Use a clean checkout with empty Gemini settings. | Run the documented startup check. Missing tools are named and optional AI stays disabled. |
| 0.2 | Accepted | Render a single scene with recorded speech and manual timestamps. | Use the bundled router test fixture and local render tools. | Step through frames 45 and 102. The packet starts at 45 and the previous caption is absent at 102. |
| 0.3 | Accepted | Build the eight-scene internet example. Compare local alignment with manual timing. | Run CPU-only with recorded clips, bundled fonts and a phone for playback. | Watch English, Hindi and both Hinglish scripts. Check the last word, acronyms and cue drift. Record cold and warm time, RAM and disk use for a 60–90 s MP4. |

### 1 · Rendering engine

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 1.1 | Accepted | Implement the [scene contract](SCENE-SCHEMA.md) and migration fixture. T03 | Load the valid fixture and its broken variants. | Duplicate an ID and remove p2. Approval fails at the right fields before encoding. |
| 1.2 | Accepted | Build hook, diagram, process flow and takeaway with versioned pins. T03, T05 | Open the internet and plant specimens with networking off. | Check labels and connectors in both examples. A missing illustration requires a reviewed fallback. |
| 1.3 | Accepted | Implement local alignment, manual timing inputs, frame conversion and safe wrapping. T04, T08 | Use clean WAV and MP3 fixtures, including mixed script and long Hindi text. | Try overlapping times and missing alignment. Reject overlaps, accept corrected timing and keep captions within two lines. |
| 1.4 | Accepted | Implement [assembly and validation](RENDERING-ENGINE.md), including pause limits. T04, T12 | Use final frame counts 1799, 1800, 2700 and 2701 with duration adjustment disabled. | Only 1800 and 2700 pass with matching duration, 1080 × 1920, 30 fps, H.264 and AAC. Reject corrupt or silent masters. |
| 1.5 | Accepted | Hash local inputs and separate boundary transitions. T05 | Render once and retain the cache report. | Edit one router label and reorder scenes. Only affected segments or boundaries rebuild. Unchanged audio hashes match. |

### 2 · Local foundation

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 2.1 | Accepted | Add [repositories](DATABASE-SCHEMA.md), indexes, private paths and startup checks. T16 | Use disposable local MongoDB and a temporary media root. | Restart after saving. Recover the project and reject out-of-root files. Verify no secrets in logs. |
| 2.2 | Accepted | Implement [HTTP contracts](API-SPECIFICATION.md) for bootstrap, catalog, drafts, assets and revisions. T13, T16 | Use local test requests with two clients on the same draft. | Reject the stale save and wrong origin. Preserve both edits for review. |
| 2.3 | Accepted | Add admission, idempotency, cancellation, leases and restart recovery. T10, T11 | Use a disposable queued project and the interruption test harness. | Submit twice, interrupt a stage and resume. Only one job publishes. A stale or cancelled attempt cannot publish. |
| 2.4 | Accepted | Implement approved shell, empty state, filters and project actions. D01, T01 | Start with an empty test library, then load sample projects. | Create, reopen, filter and rename. Cancel deletion, then confirm on a sample. Other projects and downloads remain intact. |
| 2.5 | Accepted | Build manual Idea step, notes, input limits, recording choice and language samples. D02–D03, T02, T06 | Clear test preferences and disable the network. | First use requires a choice. Paste English notes, choose Hindi and reopen. Verify Hindi persists and both Hinglish scripts preview correctly. |
| 2.6 | Accepted | Add scene cards, asset picker, inline text, autosave, version conflicts and restore. D04, T03, T13 | Open the same sample in two tabs. | Duplicate and reorder a scene, edit concurrently, recover both drafts and restore an older version without changing its source. |
| 2.7 | Accepted | Connect per-scene audition, tap timing, numeric edits and error navigation. D04, T08 | Use sample WAV, MP3 and damaged clips with alignment disabled. | Import, audition and correct a boundary. Block damaged clips and overlapping phrases. Hear the entire final word. |
| 2.8 | Accepted | Connect approval, durable progress, cancellation and recovery screens. D05, T09–T10 | Open a complete manual storyboard. | Double-click Generate, close the tab and reopen. Rejoin one job. Edits create a later draft and leave approved input intact. |
| 2.9 | Accepted | Build player, approval, download, checksum check and previous export access. D06–D07, T12, T14 | Disconnect the network, remove test keys and run Flow G from scratch. | Seek and approve the full preview. Download twice and compare hashes. A failed revision preserves the old download. |
| 2.10 | Accepted | Add usage reports, cleanup, backup and isolated restore. D08, T15 | Use a disposable project and simulated disk limits. | Clear cache, restore a valid backup to a new ID and reject a damaged copy. Low space never replaces the approved master. |

### 3 · Optional AI

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 3.1 | Accepted | Implement [adapter policy](AI-PIPELINE.md), eligibility, consent and manual boundaries. D02, T14, T18 | Start with mock adapters. Enable live checks only after verifying an unbilled project. | Decline disclosure and test manual mode. Confirm zero requests, including samples. Report unverified live access separately. |
| 3.2 | Accepted | Connect brainstorming, source notes, clarification, validation and one repair. D02, D04, T02, T18 | Load broad, contradictory and malformed response fixtures. | Choose an idea, inspect changed fields and force two invalid responses. Preserve the draft after one repair. |
| 3.3 | Accepted | Connect eligible speech, pronunciation rules, alignment and recording fallback. D03–D04, T07–T08 | Use listening fixtures for each language and remove one preset. | Listen to SQL and names, change pronunciation and inspect clip hashes. A missing preset offers recording without silent substitution. |
| 3.4 | Accepted | Handle short delays, daily exhaustion, rejection and late results. D05, T11, T18 | Simulate outages and quota exhaustion after scene two. | Observe at most two transient retries, manual daily retry and reuse of verified clips. Policy rejection cannot loop. |

### 4 · Editing and revision

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 4.1 | Accepted | Add language changes and independent Hinglish caption conversion. D03, D06, T06–T07 | Start with an approved Hindi project and original recording. | Cancel translation, then confirm a Hinglish draft. Original remains available. Switching caption script keeps audio and timing unchanged. |
| 4.2 | Accepted | Add scene and global proposals, ambiguity handling, diff, discard and restore. D04, D06, T09 | Select scene three and open a second editing tab. | Ask for larger labels. Only scene three changes. Reject stale proposals and require a new story approval for changed meaning. |
| 4.3 | Accepted | Connect revision invalidation, preview corrections and history to rendering. D04–D07, T05, T07, T09 | Save a reviewed master and cache report. | Compare label, caption, voice and scene-order edits. Verify expected rebuilds and zero speech calls for spelling. Approve every new export separately. |
| 4.4 | Planned | Review Flows A–G and resolve responsive, focus and recovery issues. D01–D08, T17 | Use the approved frames, keyboard, screen reader, reduced motion, 320 px width and 200% zoom. | Compare captures, navigate without a mouse and check mixed text. Every action remains reachable and status changes are announced. |

### 5 · MVP evaluation

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 5.1 | Accepted, manual checks deferred | Freeze the candidate and run T01–T18 from the [test matrix](TESTING-PLAN.md). | Use clean local data, simulated providers and separate eligible live runs. | Review each result and reproduce any failure. Require no lost work, invalid exports, paid calls or broken manual workflow. |
| 5.2 | Fixes delivered, awaiting creator decision | Evaluate the 20 topics, repeats, phone playback and measured system requirements. | Use the frozen candidate, score sheet, target phone and benchmark PC. | Check at least 16/20 usable within two rounds, ≥95% valid generation success, median active time ≤10 min and every export in range with matching bytes. Record the release decision. |

### 6 · Personal V1 extension

| ID | Status | Implementation and checks | Setup for review | Manual action and expected result |
| --- | --- | --- | --- | --- |
| 6.1 | Planned | After separate extension authorization implement the four later templates. D09, T20 | Use supplied numerical notes and a labeled illustrative dataset. | Review all four schematics and renders. Reject invented chart values and check their source labels. |
| 6.2 | Planned | Add optional local catalog, imports, rights, audition, trim, fades and cue editing. D09, T19 | Start with effects off and licensed test clips. | Enable effects, move a cue, edit its phrase and remove a clip. Missing anchors and files require review. |
| 6.3 | Planned | Add gain, solo, mute, ducking, peak limits and final V1 verification. D09, T19–T20 | Use overlapping loud clips, a long tail and multilingual recordings. | Mute and remix. Preserve speech, silent segments, caption timing and duration. Check the last word, rerun T01–T18 and record the V1 decision. |

## GitHub branch and commit list

Use the suggested subject when it accurately describes the delivered change. Include the phase ID in the commit body. Keep review fixes and additional checks on the original branch.

| ID | Branch | Suggested first commit |
| --- | --- | --- |
| 0.1 | `phase/0.1-workspace` | `chore(workspace): establish local TypeScript tools and startup checks` |
| 0.2 | `phase/0.2-sample` | `feat(prototype): animate the router example from a timed fixture` |
| 0.3 | `phase/0.3-playback` | `feat(prototype): export a multilingual phone playback benchmark` |
| 1.1 | `phase/1.1-contracts` | `feat(schema): validate versioned scene and phrase references` |
| 1.2 | `phase/1.2-templates` | `feat(visuals): register local assets and four MVP templates` |
| 1.3 | `phase/1.3-timing` | `feat(timeline): compile measured speech and caption boundaries` |
| 1.4 | `phase/1.4-encode` | `feat(render): validate assembled vertical video and audio` |
| 1.5 | `phase/1.5-cache` | `perf(render): reuse verified scene segments across revisions` |
| 2.1 | `phase/2.1-storage` | `feat(storage): persist projects and protect private media` |
| 2.2 | `phase/2.2-api` | `feat(api): expose versioned local project commands` |
| 2.3 | `phase/2.3-jobs` | `feat(worker): checkpoint jobs and fence stale attempts` |
| 2.4 | `phase/2.4-library` | `feat(library): build the project dashboard and navigation` |
| 2.5 | `phase/2.5-idea` | `feat(editor): capture manual ideas and video language` |
| 2.6 | `phase/2.6-storyboard` | `feat(editor): author scenes and preserve draft history` |
| 2.7 | `phase/2.7-recordings` | `feat(audio): import speech and edit phrase timing manually` |
| 2.8 | `phase/2.8-progress` | `feat(workspace): submit approved stories and recover progress` |
| 2.9 | `phase/2.9-export` | `feat(export): review and download the approved master` |
| 2.10 | `phase/2.10-backup` | `feat(storage): verify backups and recover from low disk space` |
| 3.1 | `phase/3.1-providers` | `feat(ai): gate provider access and disclose outbound content` |
| 3.2 | `phase/3.2-planning` | `feat(ai): propose validated topic ideas and storyboards` |
| 3.3 | `phase/3.3-voices` | `feat(speech): preview tested voices and cache approved narration` |
| 3.4 | `phase/3.4-quota` | `fix(ai): recover partial generation after provider failures` |
| 4.1 | `phase/4.1-translation` | `feat(editor): create translated drafts without losing originals` |
| 4.2 | `phase/4.2-revisions` | `feat(editor): review scoped conversational changes` |
| 4.3 | `phase/4.3-regeneration` | `feat(render): rebuild only affected assets after edits` |
| 4.4 | `phase/4.4-accessibility` | `fix(ui): align the complete workspace with approved Stitch screens` |
| 5.1 | `phase/5.1-regression` | `test(mvp): verify offline and assisted workflows end to end` |
| 5.2 | `phase/5.2-quality` | `test(mvp): publish creator ratings and hardware evidence` |
| 6.1 | `phase/6.1-extra-templates` | `feat(visuals): add comparison, timeline, chart and sequence templates` |
| 6.2 | `phase/6.2-effects` | `feat(audio): manage licensed effects and anchored cues` |
| 6.3 | `phase/6.3-mix` | `feat(audio): mix effects locally without shifting the timeline` |

## Review log

### 2027-01-02 - Phase 5.2 fixes and targeted verification

The creator authorized duration, language and unsupported-request fixes on [7883b32](https://github.com/nzaman7878/narratoon-ai/commit/7883b328810cf1c9d2230cdc5087fb5aa5ec6e1a). Reviews stayed paused. Phase 6.1 has not started.

- Replaced the three generic English scenes with eight-scene simulated lessons. Built-in examples include an observation, an explanation, a worked example and a question with its answer. Unmatched topics receive an editable practice outline. The simulator uses keyword matching and authored content. It does not verify arbitrary notes or guarantee language quality.
- Localized the demo narration text, captions, labels and rendered headings. Roman and mixed Hinglish use the same spoken text. Known demo captions switch scripts without changing speech. Unsupported visual requests such as interactive 3D maps and unavailable chart templates prompt for a diagram. The live planning prompt now targets 75 seconds within the 60–90 second range. No live provider call ran.
- The first six-scene attempt measured 48.67–53.70 seconds. The question and worked answer added two scenes. The existing speech speed, scheduler limits and master validator stayed unchanged.

**Targeted results.** The final working tree on the phase branch passed the build, web type check, demo tests and [fixed topic matrix](TESTING-PLAN.md#evaluation-set). The local scorecard records the pre-commit base. These results cover the changes delivered with this entry.

| Test | Result |
| --- | --- |
| 20 primary topics | 20/20 passed measured duration preflight. English 65.87–68.27 s, Hindi 69.73–72.03 s, Roman Hinglish 69.30–71.90 s, mixed Hinglish 68.20–70.87 s. |
| Internet repeats | Hindi 70.63 s, Roman and mixed 68.17 s each. The two Hinglish runs had matching audio checksums for every scene. |
| Input controls | 5/5 expected outcomes. Broad, unsupported and conflicting topics asked for clarification. Oversized input was blocked. The notation control produced a draft. |
| Display and language | All 20 topics exercised in all four modes. Script conversion preserved spoken text. All 548 distinct captions fit within two lines in the bundled fonts. |
| Single diagnostic render | Q04 water cycle, mixed Hinglish, 8 freshly rendered scenes, 2,087 frames, 69.57 s. The worker validated the H.264/AAC master with no added holds. Synthetic phrase boundaries used the longest internal quiet gaps. The fixture bypasses user approval and does not measure human timing accuracy. |

Reproduce from the repository root with installed dependencies and Chrome. The render test writes only synthetic artifacts under ignored local storage.

```powershell
npm.cmd run build
node_modules\.bin\tsc.cmd -p apps/web --noEmit --incremental false
node tests/demo-lessons.mjs
node tests/quality.mjs
node tests/demo-render.mjs
```

The render fixture was run from a local copy before adding the clean-checkout output directory guard. The committed script also passed syntax checking. No broad regression run, hardware benchmark or design review ran.

**Release remains on hold.** The 23 duration checks are preflight results. One diagnostic master cannot establish a 95% success rate among creator-approved storyboards. The 16/20 usability target, active creator time, final approved download comparisons, real phone checks and previously deferred cases remain open. For manual testing use [the local simulation](../README.md#optional-ai-safeguards), select Water cycle and mixed Hinglish, check each phrase and the last word, and verify the approved download. Record results privately. Await the creator’s decision on this fix before any extension work.


### 2027-01-02 - Phase 5.2 quality results and release hold

The creator accepted [Phase 5.1 at bb99b7b](https://github.com/nzaman7878/narratoon-ai/commit/bb99b7b21f1d3698f34fa0a83fd7c65fa389bd63) with the remaining manual checks deferred. That revision is the frozen application candidate. Only Phase 5.2 tests ran. Reviews remain paused.

**Release decision — hold the MVP.** The offline simulator produced no full-length videos for the [20 fixed topics](TESTING-PLAN.md#evaluation-set). The separate internet benchmark passed media checks. It cannot establish creator acceptance, real provider performance or phone playback.

| Gate | Observed result |
| --- | --- |
| At least 16 of 20 usable within two rounds | 0 of 20 demonstrated. All 20 incomplete cases count as unusable. Zero creator ratings, zero edit rounds. |
| At least 95% generation success | No creator-approved inputs. Rate undefined. All 20 stopped at duration preflight. Three repeats are excluded. |
| Median active creator time at most 10 minutes | No observed creator sessions. Render waits are excluded. |
| 60–90 seconds and matching approved downloads | No approved topic exports to compare. Five separate 64-second benchmark files passed media validation. |
| No paid calls | Passed. Only local simulations and synthesis ran. Live eligibility remains unverified. |
| Phone and human timing checks | Pending on the target phone. No hand marks or subjective ratings assumed. |

#### Topic results

Each cell shows the fixture ID and measured speech length in seconds after rounding each clip up to a frame. The planner made one mock request per input, with no repair retries. Each draft used hook, process flow and takeaway templates version 1.2 with local eSpeak NG 1.0.2. The test reimported the first four sets of generated WAVs to verify decoding in all modes. Personal recordings were excluded.

| English | Hindi | Roman Hinglish | Mixed Hinglish |
| --- | --- | --- | --- |
| Q01 Internet 8.10 | Q02 Photosynthesis 7.83 | Q03 Bicycle brakes 7.80 | Q04 Water cycle 7.67 |
| Q05 RAM and storage 8.17 | Q06 Renewable energy 7.63 | Q07 Evaporation and boiling 8.40 | Q08 Solar and wind 8.20 |
| Q09 Butterfly life cycle 8.17 | Q10 Seed germination 7.77 | Q11 Parcel delivery 8.07 | Q12 Moon phases 7.60 |
| Q13 Feedback loops 7.80 | Q14 Coin probability 8.20 | Q15 Sorting 8.00 | Q16 Thermostat 8.17 |
| Q17 SQL acronyms 7.97 | Q18 Kilometres and metres 8.20 | Q19 25% of 80 8.60 | Q20 Sample counts 10, 20 and 30 — 9.37 |

Internet repeats measured R01 Hindi 8.00 s, R02 Roman 8.10 s and R03 mixed 8.10 s. All three stopped at the same gate. The mock planner uses three generic English questions or statements even when a different language is requested. Actual synthesized lengths were 228–281 frames against a minimum of 1,800. The scheduler correctly refused to fill the gap. No script was padded or substituted. The test uses in-memory job storage and simulated consent for synthetic clips only.

Four of five controls behaved as expected. Vague and conflicting topics prompted clarification. Oversized input was blocked before dispatch. A notation case with a name, a large number and mixed units reached a plan, with semantic accuracy unassessed. An unsupported request for a live 3D map received a generic plan without clarification. The first run recorded these failures. The test now exits with a failing status for blocked drafts or unexpected controls. A repeat produced identical result data.

#### Playback and hardware

Windows 11 x64 build 26300, AMD Ryzen 5 5600H, 15.35 GiB usable RAM and 28.64 GiB initially free on disk. Chrome used SwiftShader with two rendering workers and software H.264. These results cover one workstation. Minimum and recommended hardware remain unestablished.

| Scripted internet run | Preview s | First frame s | Alignment ms | Export s | Through validation s | Peak system GiB | Worker MiB | Run growth MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| English cold | — | 23.0 | 12.2 | 164.7 | 166.9 | 12.28 | 928 | 121 |
| English warm | 24.3 | 23.4 | 11.6 | 165.3 | 167.4 | 12.04 | 862 | 104 |
| Hindi | 20.6 | 21.2 | 11.8 | 162.9 | 165.0 | 11.87 | 817 | 114 |
| Roman Hinglish | 20.4 | 23.3 | 11.6 | 165.7 | 167.8 | 11.48 | 821 | 110 |
| Mixed Hinglish | 12.8 | 14.8 | 12.9 | 157.6 | 159.7 | 12.13 | 781 | 115 |

Cold starts a worker with existing OS caches. Preview measures setup through one half-size still. Mixed reuses Roman speech. Alignment measures energy detection within known slots. Peak system usage includes unrelated processes. Worker RSS excludes child processes. Disk growth and RAM are sampled, so short peaks may be missed.

The first preview attempt stopped after Roman. The exact cause was unconfirmed. The benchmark now tolerates disappearing browser files during baseline and periodic storage sampling and identifies the baseline stage separately. A fresh preview run passed all four modes.

All five scripted outputs passed 1080 × 1920, 30 fps, H.264, mono 48 kHz AAC, frame timestamp and audio checks. English runs were byte-identical. The two Hinglish versions shared encoded AAC and cue frames. Caption panel visibility matched all 9,600 frames. All 120 decoded speech starts and 40 packet appearances matched their expected frames using the fixed-slot detector and pixel probes. No automated outlier exceeded 200 ms. These checks cannot establish intelligibility, glyph quality or semantic alignment.

#### Reproduction and manual evidence

Run from the repository root with installed dependencies and local Chrome. Use the full run directory printed by the benchmark in the last command. Keep generated data under ignored `renders/`.

```powershell
npm.cmd run build
node tests/quality.mjs
node dist/apps/worker/src/benchmark.js --preview
node dist/apps/worker/src/benchmark.js
node tests/playback.mjs renders/internet-<full-run-id>
```

The [topic test](../tests/quality.mjs) writes local results and a scorecard in a new quality directory. Its exit code is 1 for this candidate. The [playback check](../tests/playback.mjs) writes local checksums, cue results and a cue sheet alongside the five videos. The phase run used a fresh full benchmark followed by the preview retry. No regression suite or live provider test ran.

For manual checks, play the four language files on the target phone through the last word. Check contrast, caption clipping, pronunciation and repeated or missing speech. In the cue sheet record heard phrase starts, observed packet starts and any intentional offsets in milliseconds for scenes 1, 4 and 8. Flag absolute differences over 200 ms after offsets. Keep any phone evidence private.

Before reconsidering release, use complete localized scripts and eligible narration, rerun the same topics without substitutions, and retain original failures. Record creator approvals, active seconds excluding waits, revisions, usability and approved/downloaded hashes separately for each case. Resolve or explicitly account for deferred Phase 5.1 checks. Phase 6.1 remains outside the MVP and needs separate authorization.


### 2027-01-02 - Phase 5.1 offline regression results

The creator accepted [Phase 4.3 at b9e3e5f](https://github.com/nzaman7878/narratoon-ai/commit/b9e3e5f4eb1fbff773c2be8685abb333bf7479e5) and temporarily resumed testing. No creator test results were reported. The candidate is the delivery commit on `phase/5.1-regression`. Reviews remain paused. Phase 5.2 requires a separate decision.

The initial build failed on an undefined project key, a nullable render captured by a nested function and a MongoDB replacement containing the immutable ID. Fixed all three. The first WAV import failed because the bundled Windows FFmpeg lacks the raw PCM output muxer. Imports, alignment conversion and master decoding now extract PCM from WAV output. Earlier harness failures involved an incorrect return-field assertion, a DELETE body without a length, mock setup, timing created before normalization and viewport width including the scrollbar. The corrected local checks passed.

From the repository root with installed dependencies, Node 22.19, local Chrome, MongoDB 6.0 and bundled Windows media tools, run the following in PowerShell. The database and media folders are temporary. The router sample stays in ignored local storage. All fixtures are synthetic. No live provider or paid calls were made.

```powershell
npm.cmd test
npm.cmd run check
npm.cmd run sample
node_modules\.bin\tsc.cmd -p apps/web --noEmit --incremental false
$env:NEXT_TELEMETRY_DISABLED='1'
node node_modules/next/dist/bin/next build apps/web --webpack
node tests/library.mjs
node tests/duration.mjs
node tests/offline.mjs 'C:\Program Files\MongoDB\Server\6.0\bin\mongod.exe' --render
```

All 23 existing tests passed. Diagnostics, sample render, web type checking and production build passed. The render run used the normalized [router fixture](../packages/contracts/fixtures/router.v1.json), manual phrase boundaries and a synthetic tone repeated over 18 scenes. It checks the pipeline independently of speech quality. Omit `--render` for the shorter integration run. The full run passed before import cleanup and optional executable argument handling. The shorter run passed again afterward.

| Case | Result | Evidence and outstanding work |
| --- | --- | --- |
| T01 | Partial | Empty library, create, rename, filter, reopen, delete and owned file removal passed. Check deletion during active work and external file preservation. |
| T02 | Partial | Blank topic, 2,000/2,001 topic and 20,000/20,001 note limits passed. Check ambiguous, conflicting and embedded instructions in the UI. |
| T03 | Pass | Contract tests rejected duplicate IDs, missing references, invalid endpoints, templates, assets and markup. |
| T04 | Pass | Scheduler accepted 1,800 and 2,700 frames and rejected 1,799 and 2,701 without adjustment. Gap and total limits passed. Independent stream and frame probes verified 60 and 90 second masters. |
| T05 | Partial | Router cue at frame 45 passed. A single label change reused 17 of 18 scene videos and all 18 timing records. Check reordering and adjacent transitions. |
| T06 | Partial | Language mismatch rejected and language survived reopening. Check translation cancellation, confirmation and project switching. |
| T07 | Partial | Display changes preserved spoken identity. Voice and pronunciation changes altered audio keys. Check script switching, missing presets and actual speech counts. |
| T08 | Partial | WAV and MP3 decoding, 16 kHz conversion, manual fallback and invalid boundaries passed. Check long Hindi text and pauses visually. |
| T09 | Partial | Preview label change kept the recording and requested confirmation. Spoken change required replacement. Old download stayed intact. Check in-flight editing and restore. |
| T10 | Partial | Repeated admission and exclusive claims passed. Check lease expiry, worker termination at each checkpoint and stale publication. |
| T11 | Partial | Late completion after cancellation was rejected. Two transient retries and daily quota pause passed. Check interruption during speech and reconnect. |
| T12 | Pass | Seeded proxy refused, repeated bytes matched, same-length corruption returned 410. Both real 63 second exports matched their approved SHA-256. |
| T13 | Partial | Competing writes returned 200 then 412 and preserved the winner. Check failed flush and debounce navigation in two tabs. |
| T14 | Partial | Manual gate made zero mock calls. Two local 1,890-frame masters completed from stored clips with no provider adapter. Check network isolation and the entire manual UI path. |
| T15 | Partial | Simulated zero space reported required bytes. Empty cache cleanup, distinct restore and damaged archive rejection passed. Check a populated cache and protected media. |
| T16 | Partial | Wrong origin, invalid path and cross-project download denied. Browser build passed. Complete the diagnostics and backup privacy checks separately. |
| T17 | Partial | Headless Chrome passed empty library width, reduced motion preference and Tab focus at 320 and 1,280 pixels. Check full keyboard flow, focus return, 200% zoom, screen reader and phone playback. |
| T18 | Partial | Successful mock brainstorm, manual denial and two malformed responses with exactly one repair passed. Check unavailable voices and provider denial in the UI. |

For manual testing, follow [preview correction steps](../README.md#correct-a-preview-and-regenerate) with disposable media. Keep the earlier approved download, edit one label, regenerate and approve the new master separately. Confirm the old download still matches and the new file plays through the last word on a phone. Report any lost draft, stale publication or mismatched download before release. The remaining matrix items and live eligibility are open. No release decision was made.


### 2027-01-02 - Phase 4.3 delivery - Implemented, untested

Branch `phase/4.3-regeneration` connects [preview corrections](../README.md#correct-a-preview-and-regenerate), approval reuse after eligible display edits, verified timing checkpoints, selective scene rendering, render history and a per-scene report. Confirmed personal clips are retained during partial narration work. Assembly receives the revision's source IDs. New masters require separate export approval.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, startup, T05, T07, T09, rendering, playback or live request was performed. Reuse counts, timing, correction behavior and export preservation remain unverified. Phase 5.1 is a regression run and remains paused pending explicit authorization to resume testing.

### 2027-01-02 - Phase 4.2 accepted

The creator accepted [61be201](https://github.com/nzaman7878/narratoon-ai/commit/61be201805ad1cdaad4ec68da45eaaedd99e1230) and authorized Phase 4.3. No new manual results were reported.

### 2027-01-02 - Phase 4.2 delivery - Implemented, untested

Branch `phase/4.2-revisions` adds [scene and whole-story revisions](../README.md#conversational-revisions) from Storyboard and Preview. Local commands and optional assisted proposals use a frozen source, scope checks, clarification, before/after comparisons, keep, discard and history restoration. Label sizing is independent of artwork sizing. A matching approval can be reused for visual styling. New spoken text requires replacement audio and approval. Existing approved exports stay available.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, startup, T09, conflict exercise, visual review, simulation or live provider request was performed. Scope enforcement, playback and approval reuse remain unverified. Phase 4.3 awaits approval.

### 2027-01-02 - Phase 4.1 accepted

The creator accepted [06a2bd7](https://github.com/nzaman7878/narratoon-ai/commit/06a2bd72d6a4c3b68ccfbff7de04911b20070464) and authorized Phase 4.2. No new manual results were reported.

### 2027-01-02 - Phase 4.1 delivery - Implemented, untested

Branch `phase/4.1-translation` connects [language changes](../README.md#change-language) in Storyboard and Preview. Creators can translate locally or edit an assisted proposal before saving. New language drafts require replacement audio. Hinglish caption-only drafts retain recordings and timing. History identifies language and caption script. Approved exports remain separate.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, startup, T06, T07, simulation, playback, visual review or provider call was performed. Translation quality and audio preservation remain unverified. Phase 4.2 awaits approval.

### 2027-01-02 - Phase 3.4 accepted

The creator accepted [54af61f](https://github.com/nzaman7878/narratoon-ai/commit/54af61ff43954c0a1f342baf92c8c48414483678), completing Milestone 3, and authorized Phase 4.1. No new manual results were reported.

### 2027-01-02 - Phase 3.4 delivery - Implemented, untested

Branch `phase/3.4-quota` adds persistent per-request backoff, explicit quota and unknown-result recovery, non-retryable denial and rejection messages, and scene-level speech checkpoints. Disclosure version 3 explains automatic retries. Planning and speech dialogs support leaving paused work in the library and resuming the saved action. See [local recovery simulations](../README.md#local-recovery-simulations).

The creator handles manual testing. Assistant testing and reviews remain paused. No build, startup, T11, T18, simulated outage, cancellation exercise or live request was performed. Provider behavior and timing remain unverified. Phase 4.1 awaits separate approval.

### 2027-01-02 - Phase 3.3 accepted

The creator accepted [4ba1879](https://github.com/nzaman7878/narratoon-ai/commit/4ba1879e1c7de0f37201cd4f282fd2e5af9177bd) and authorized Phase 3.4. No manual results were reported.

### 2027-01-02 - Phase 3.3 delivery - Implemented, untested

Branch `phase/3.3-voices` adds [speech setup](AI-PIPELINE.md#speech-setup), sample playback, approval for the saved narration, pronunciation-aware scene caching, optional local alignment and recording fallback. Manual mode retains local-only recording controls. Voice selection is scoped to language and model. No live preset is enabled by default.

The creator handles manual testing. Assistant testing and reviews remain paused. No builds, startup, listening sessions, T07, T08, simulation runs or live provider calls were performed. Live model eligibility, pronunciation, alignment and playback remain unverified. Phase 3.4 awaits approval.

### 2027-01-02 - Phase 3.2 accepted

The creator accepted [ee2139f](https://github.com/nzaman7878/narratoon-ai/commit/ee2139f0626c14d4d9ebec07ea682e69d88379da) and authorized Phase 3.3. No manual results were reported.

### 2027-01-02 - Phase 3.2 delivery - Implemented, untested

Branch `phase/3.2-planning` connects assisted brainstorming, selected reference notes, clarification and validated scene proposals. The worker permits one structured repair. Keep changes saves against the original draft pointer. Discard and failed requests leave the idea intact. The [local simulation](../README.md#optional-ai-safeguards) uses synthetic English examples.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, app startup, T02, T18, mock run or Gemini request was performed. Live eligibility and provider behavior remain unverified. Phase 3.3 awaits separate approval.

### 2027-01-02 - Phase 3.1 accepted

The creator accepted [d182448](https://github.com/nzaman7878/narratoon-ai/commit/d1824481dea4070d0a91b6de7836ec2ed65917cc) and authorized Phase 3.2. No manual results were reported.

### 2027-01-02 - Phase 3.1 delivery - Implemented, untested

Branch `phase/3.1-providers` adds [worker eligibility](AI-PIPELINE.md#worker-eligibility), separate text and speech decisions, operation-specific disclosure, saved draft mode checks and [local simulations](../README.md#optional-ai-safeguards). Manual mode remains the default. The worker requires an explicit per-run attestation for each model. Live planning and speech transports remain in Phases 3.2 and 3.3.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, app startup, mock runs, T14, T18 or live provider requests were performed. No billing, pricing, model access or voice eligibility was verified.

### 2027-01-02 - Phase 2.10 accepted

The creator accepted [79491df](https://github.com/nzaman7878/narratoon-ai/commit/79491df921a9c2dd927fb69301b1995da1ffd096), completing Milestone 2, and authorized Phase 3.1. The intervening local status note is preserved. No new manual results were reported.

### 2027-01-02 - Project status check

The clean local branch and remote `phase/2.10-backup` both pointed to implementation `79491df` before this documentation update. The checklist confirms 17 accepted phases out of 31. Phase 2.10 remains implemented and untested. No build, T15, app or provider checks ran. Phase 3.1 remains on hold for creator acceptance.

### 2027-01-02 - Phase 2.10 delivery - Implemented, untested

The creator approved [D08 Storage and backup](https://github.com/nzaman7878/narratoon-ai/commit/7fa208cba09c80da7b7d511afc9aac8ccff49827). Branch `phase/2.10-backup` adds [local tools](../README.md#storage-and-backups), usage reports, confirmed cache clearing, disk preflight and retry, safe diagnostics, checksum inventories and restore into a separate project. The setup screen explains migration to a separate library. Backups are local and unencrypted.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, T15 run, app startup, backup, restore or cleanup was performed. Phase 3.1 awaits acceptance.

### 2027-01-02 - D08 Stitch drafts

Stitch reported 14 new frames on the existing private canvas. The [design handoff](../design/README.md#d08-storage-and-backup-drafts) lists six desktop and mobile pairs and two variants boards. Phase 2.10 remains planned pending creator approval. No application changes, tests or reviews were performed.

### 2027-01-02 - Phase 2.9 accepted

The creator accepted [eb81715](https://github.com/nzaman7878/narratoon-ai/commit/eb81715b2b95cea349d37e09d0d4dfab1fe56cb4) and authorized D08 Stitch design work. No manual results were reported. Assistant testing and reviews remain paused.

### 2027-01-02 - Phase 2.9 delivery - Implemented, untested

The creator approved [D06 Preview and D07 Export](https://github.com/nzaman7878/narratoon-ai/commit/746c8be7c14f2eec438390e9c98af118d50f77e5). Branch `phase/2.9-export` adds [playback and approval](../README.md#preview-and-export), scene navigation, timing adjustments, checksum verification, versioned downloads and access to earlier approvals. Missing or changed files block download. Rebuilding starts a draft for new generation and approval.

The creator handles manual testing. No app startup, build, playback, T12, T14 or review was performed. The current worker produces full masters only. Revise opens the storyboard. Translation and conversational proposals remain in Phase 4. Backup management requires D08 and Phase 2.10.

### 2027-01-02 - D06 and D07 Stitch drafts

Stitch reported 20 new frames on the existing private canvas. The [design handoff](../design/README.md#d06-preview-and-d07-export-drafts) lists nine desktop and mobile pairs plus the Revision and Download variants boards. No application changes, tests or design reviews were performed. Phase 2.9 remains planned pending creator approval.

### 2027-01-02 - Phase 2.8 accepted

The creator accepted [8c8b4c2](https://github.com/nzaman7878/narratoon-ai/commit/8c8b4c2d70670429e7bb33701c9235311cdc2242) and authorized D06 and D07 Stitch design work. No new manual test results were reported. Assistant testing and reviews remain paused.

### 2027-01-02 - Phase 2.8 delivery - Implemented, untested

The creator approved [D05 Generation and Recovery](https://github.com/nzaman7878/narratoon-ai/commit/f2771dc0320f50a47eab0fb0355928f9859b7519). Branch `phase/2.8-progress` connects [approval and generation](../README.md#approval-and-generation) to the local queue. It adds saved story submission, job reconnection, checkpoint progress, cancellation, retry, separate draft editing and recovery for duration, recording, timing, storage and output issues.

The creator handles manual testing. Assistant testing and reviews remain paused. No build, app startup, T09, T10 or visual review was performed. The worker uses local recordings. Quota and provider messaging depend on corresponding job states and future provider integration. Playback and export approval remain pending Phase 2.8 acceptance and D06 and D07 approval.

### 2027-01-01 - D05 Stitch drafts

Stitch reported 16 new frames on the existing private canvas. The [design handoff](../design/README.md#d05-generation-and-recovery-drafts) records D05.01 through D05.07 in desktop and mobile layouts and both variants boards. The drafts remain unreviewed and await creator approval. No application changes or testing took place. Phase 2.8 remains planned.

### 2027-01-01 - Phase 2.7 accepted

The creator accepted [de62806](https://github.com/nzaman7878/narratoon-ai/commit/de62806baebd8e65aa3aaa9afbedb68ace3a04c6) and authorized D05 Stitch design work. No new manual test results were reported. Assistant testing and reviews remain paused.

### 2027-01-01 - Phase 2.7 delivery - Implemented, untested

The creator accepted [Phase 2.6](https://github.com/nzaman7878/narratoon-ai/commit/0bbdc1a6bf0287ebb2c42a2b9f2c6a002fc706a1). Branch `phase/2.7-recordings` uses approved D04.06 and D04.07 for [local recording and timing](../README.md#recordings-and-phrase-timing). The editor adds per-scene WAV and MP3 import, measured playback, waveform seeking, tap and keyboard marks, millisecond entry, linked errors and schematic cues. Draft history stores unfinished marks. Only confirmed, validated timing is prepared for the worker.

The creator handles manual testing. No application startup, recording import, playback, build, T08 run or review was performed. Alignment is manual. Recording removal detaches the clip and preserves prior drafts. Generation stays disabled. Phase 2.8 follows acceptance and D05 approval.

### 2027-01-01 - Phase 2.6 delivery - Implemented, untested

The creator approved all [D04 designs](../design/README.md#d04-storyboard-drafts) recorded at [2d7ab4b](https://github.com/nzaman7878/narratoon-ai/commit/2d7ab4bef0ed638435d859b07e3f1bcdd848a7d0). Branch `phase/2.6-storyboard` adds the [storyboard editor](../README.md#storyboard-editor), four templates, scene management, local visual selection, narration, captions, pronunciation hints and phrase-linked motion. The editor saves after one second of inactivity. History includes conflicting candidates and restores into new drafts. Local JSON copies contain plan and notes only.

The portrait is schematic. Recording and timing remain in Phase 2.7. Generation stays disabled until Phase 2.8. No build, browser preview, T03, T13, manual test or review was performed. The creator handles testing. Corrected the stale Phase 2.1 row to reflect the existing acceptance entry without changing progress.

### 2027-01-01 - D04 Storyboard drafts

Stitch reported 18 new frames on the existing private canvas. The [design handoff](../design/README.md#d04-storyboard-drafts) records D04.01 through D04.08 in desktop and mobile layouts, plus the editing and audio/approval variants boards. The creator has not yet approved D04. No application changes, tests or design reviews were performed. Phase 2.6 remains planned.

### 2027-01-01 - Phase 2.5 accepted

The creator accepted Phase 2.5 and authorized D04 design work on top of [b4f2039](https://github.com/nzaman7878/narratoon-ai/commit/b4f2039). The earlier API startup result remains recorded below. No new editor test results were reported.

### 2027-01-01 - API startup fix awaiting creator review

The requested restart reproduced a TypeScript build failure before the API could listen. Fixed the pacing comparison, preserved scene validation inside the timing callback and aligned storage types with Node and Mongoose. The normal `npm run api` build and startup passed. Bootstrap, library status and project listing returned HTTP 200 through the web app. Synthetic pacing checks passed for adding a frame, removing a silent frame and rejecting an impossible reduction. T02, T06 and manual editor review remain pending.

### 2027-01-01 - Phase 2.5 delivery - Implemented, untested

The creator approved the [D02 and D03 designs](../design/README.md#d02-and-d03-studio-01-drafts) from [35d3fbf](https://github.com/nzaman7878/narratoon-ai/commit/35d3fbf6d6b06ad96651e7c6afe17cc0d710952d). Branch `phase/2.5-idea` adds the [manual editor](../README.md#manual-idea-editor), notes and limits, audience, language and script samples, recording choice, versioned autosave and confirmation of new project defaults. Conflicts keep local text visible for copying. Unsaved edits are held in memory only.

Start manually opens a blank storyboard. Scene editing and history follow in Phase 2.6 after D04 approval. Recording import, remote planning and voice auditions remain in later phases. No build, T02 or T06 run, manual test or review was performed. The creator handles manual testing.

### 2027-01-01 - D02 and D03 Stitch drafts

Stitch reported 11 new frames for each group on the existing Studio 01 canvas. The [handoff](../design/README.md#d02-and-d03-studio-01-drafts) lists ten desktop and mobile pairs and two variants boards. The private canvas and exports stay outside Git. No application changes, tests or design reviews were performed. Both groups await approval before Phase 2.5.

### 2027-01-01 - Phase 2.4 accepted

The creator accepted [54baad6](https://github.com/nzaman7878/narratoon-ai/commit/54baad6fa6dd3b440763e5468bafd8bfee4b6c7a) and authorized the D02 and D03 design work. No test results were reported. Phase 2.5 remains planned.

### 2027-01-01 - Phase 2.4 delivery - Implemented, untested

Branch `phase/2.4-library` starts at [5ffaf86](https://github.com/nzaman7878/narratoon-ai/commit/5ffaf861d5443b6f208fbbf6bea23b2c5396e757). Implemented the approved D00.01 and D01 library in Oxblood & Vellum. Added a Next.js shell, first visit, project filters, rename, approved file download, confirmed deletion, pending cleanup and service recovery. [Local startup](../README.md#project-library) uses separate web and API processes.

The project destination is a read-only shell. Covers are schematic. Full Idea editing, export approval and storage management stay in their respective phases. At 390 px the grid uses two columns per D01.02 mobile and below 380 px it switches to one per R2. This supersedes the earlier blanket single-column note for the library grid.

The creator continues to handle manual testing. No build, browser preview, T01 run, database access, deletion or review was performed. D02 and D03 must be approved before Phase 2.5.

### 2027-01-01 - D00.01 and D01 approved

The creator approved the shared components, library designs including the [R2 additions](https://github.com/nzaman7878/narratoon-ai/commit/6027f3020d19d555e705252e2670f082525a4cf2) and Oxblood & Vellum. Phase 2.4 is authorized. Testing and reviews remain paused.

### 2027-01-01 - D00.01 and D01 Stitch drafts - R2

After [995ea44](https://github.com/nzaman7878/narratoon-ai/commit/995ea44be7ff327566e6bbd5a5d3d4bdfc935fad), six additional frames were created in the existing Narratoon Stitch project. The [R2 handoff](../design/README.md#r2-design-drafts) records the component correction board and the five narrow library states. Oxblood & Vellum remains a proposal. Frame names identify drafts only. No design review, accessibility checks, export approval or application implementation took place. Phase 2.4 remains planned.

### 2027-01-01 - Phase 2.3 accepted

The creator accepted [53b4b41](https://github.com/nzaman7878/narratoon-ai/commit/53b4b41fe41a410e360915b578aff09fec0357ee) and authorized D00.01 and D01 design work only. Testing and reviews remain paused. No verification result is implied by acceptance.

### 2027-01-01 - Phase 2.3 delivery - Implemented, untested

Branch `phase/2.3-jobs` starts at [8ccb3c7](https://github.com/nzaman7878/narratoon-ai/commit/8ccb3c7307dc3f01cf2630de3663af6f83800c63). Added durable generation commands, immutable revision snapshots, cancellation, retries, database-time worker leases, artifact checks and recoverable publication. The [manual worker](../README.md#local-generation-worker) uses imported recordings and confirmed phrase marks. Remote providers remain deferred.

The creator continues to handle manual testing. No build, startup, HTTP call, database access, interruption, T10 or T11 run, render or review request was performed. Phase 2.4 has not started. Complete and approve D00.01 and D01 before UI implementation.

### 2027-01-01 - Phase 2.2 accepted

The creator accepted [094931f](https://github.com/nzaman7878/narratoon-ai/commit/094931f382ec6024f81aa77f70f7dd8cb5aff82f) and authorized Phase 2.3. Testing and reviews remain paused. No verification result is implied by acceptance.

### 2027-01-01 - Phase 2.2 delivery - Implemented, untested

Branch `phase/2.2-api` starts at [1a37109](https://github.com/nzaman7878/narratoon-ai/commit/1a371095c1991b3891c4014c35796aeba0758aca). Added the loopback Express API, bootstrap, catalog, disclosure, library commands, conditional draft saves, revision history and restore, and project-scoped recording imports and range reads. [Local setup](../README.md#local-http-api) and [contract details](API-SPECIFICATION.md#phase-22-scope) include the process-local replay limit. Durable job commands follow in 2.3.

The creator continues to handle manual testing. No builds, API startup, database access, T13 or T16 checks, or review requests were performed. No outcome is claimed for concurrent saves or media playback.

### 2027-01-01 - Phase 2.1 accepted

The creator accepted [7cfac18](https://github.com/nzaman7878/narratoon-ai/commit/7cfac18f1be06c5f56205225aca3b8e0bcc035cb) and authorized Phase 2.2. Testing and reviews remain paused. No verification result is implied by acceptance.

### 2027-01-01 - Phase 2.1 delivery - Implemented, untested

Branch `phase/2.1-storage` starts at [d20ae11](https://github.com/nzaman7878/narratoon-ai/commit/d20ae11abc4364116ab42771c738cae492c3c669). Added Mongoose 9.14.2 models and indexes for eight collections, project-scoped repositories, immutable draft candidates, private media access and a [local startup command](../README.md#local-storage). This phase covers the storage part of T16. HTTP access controls and job recovery remain in Phases 2.2 and 2.3.

The creator continues to handle manual testing. No build, database connection, startup probe, T16 run or review request was made. No user database or media was initialized during delivery.

### 2027-01-01 - Phase 1.5 accepted

The creator accepted [7f9bc6d](https://github.com/nzaman7878/narratoon-ai/commit/7f9bc6d0c8947f1cbf5ec860e915cf307ab23aa4) and authorized Phase 2.1. Testing and reviews remain paused. No verification result is implied by acceptance.

### 2027-01-01 - Phase 1.5 delivery - Implemented, untested

Branch `phase/1.5-cache` starts at [29abd83](https://github.com/nzaman7878/narratoon-ai/commit/29abd83e194ea05fab823ad2fbed9d062c55f1c7). Added canonical visual keys, verified silent segment reuse, separate holds and crossfades, recording lookup by scene ID and a private cache report. Template version 1.2 removes the position number from scene headings. [Refresh old timelines and use the cache](../README.md#local-render-cache).

The creator continues to handle manual testing. No build, render, T05 run or review request was made. Cache hit rates, playback and actual render savings remain unknown. Phase 2.1 is pending.

### 2027-01-01 - Phase 1.4 accepted

The creator accepted [a3c9482](https://github.com/nzaman7878/narratoon-ai/commit/a3c9482a4242d0d3ec3506308cd7e420892bb893) and authorized Phase 1.5. Testing and reviews remain paused. No verification result is implied by acceptance.

### 2027-01-01 - Phase 1.4 delivery - Implemented, untested

Branch `phase/1.4-encode` starts at [debddd8](https://github.com/nzaman7878/narratoon-ai/commit/debddd8568ddf9a4895eb4139435b425ffc4d764). Added scene assembly, bounded whole-frame pause and hold changes, FFmpeg muxing, full decode checks and a local master integrity record. See [local assembly](../README.md#local-video-assembly). Phase 1.5 retains separate transition rendering and cache work.

The creator continues to handle manual testing. No builds, T04 or T12 runs, render checks or review requests were performed. Runtime media validation is part of the implementation. No playback or device result is claimed.

### 2027-01-01 - Phase 1.3 accepted

The creator accepted [f1d4235](https://github.com/nzaman7878/narratoon-ai/commit/f1d4235c928f1d468109db3841cc9ba0d26c83d9) and authorized Phase 1.4. Testing and reviews remain paused. Acceptance records the creator's decision without implying any verification outcome.

### 2026-12-31 - Phase 1.3 delivery - Implemented, untested

Branch `phase/1.3-timing` starts at [e55279a](https://github.com/nzaman7878/narratoon-ai/commit/e55279ada89fcd35d608e81b923eb59bfae17f5e). Added single-scene WAV and MP3 timing, optional local word matching, offline tap and numeric input, exact sample-based frame counts and measured two-line captions. Template versions advance to 1.1 for the caption layout change. See [local timing instructions](../README.md#local-scene-timing).

The creator continues to handle manual testing. Builds, automated checks, visual QA and review requests remain paused. No T04 or T08 outcome is claimed. Assembly, pacing limits and encoded duration checks remain in Phase 1.4.

### 2026-12-31 - Phase 1.2 accepted

The creator accepted [f6de123](https://github.com/nzaman7878/narratoon-ai/commit/f6de123e4f2f533a062fca429948c2efc9b321df) and authorized Phase 1.3. Testing and reviews remain paused at the creator's request. No verification outcome is implied by acceptance.

### 2026-12-31 - Phase 1.2 delivery - Implemented, untested

Branch `phase/1.2-templates` starts at `860a510`. Added the local illustration registry, four templates, phrase-driven motion, pinned router rendering and the offline Internet and plant gallery. The gallery includes an explicit labeled replacement option for missing artwork. See the [manual commands](../README.md#offline-motion-specimens).

The creator paused testing and reviews. No build, T03/T05 runs, visual checks or review request for this delivery. Phase 1.2 stays outside the accepted count. Phase 1.3 has not started.

### 2026-12-31 · Phase 1.1 accepted

The creator accepted [b139214](https://github.com/nzaman7878/narratoon-ai/commit/b139214cc953e2f6fbbfe2026f9959bcd4791160) on [PR #6](https://github.com/nzaman7878/narratoon-ai/pull/6) and authorized Phase 1.2. The creator is handling manual testing and will report issues. Automated testing and review requests are temporarily paused. Repository privacy safeguards remain active.

### 2026-12-31 · Phase 1.1 delivery · Awaiting creator review

- Branch `phase/1.1-contracts` from `34c9433`. Commit subject `feat(schema): validate versioned scene and phrase references`. Updated the contracts workspace, npm scripts and lockfile, worker sample preflight, fixtures, tests, README, schema notes and this plan. No application UI changed.
- [T03](TESTING-PLAN.md) passed in a disposable clean copy from the repository root. `npm ci --offline --ignore-scripts --no-audit --no-fund` used cached dependencies. `npm test` passed 23/23. `npm run check` passed with MongoDB still unavailable for 2.1. `npm run sample` produced 105 frames with AAC. No external model, credentials or real media needed.
- `npm run check:scene` accepted the current router fixture and a migrated v0 copy. The six negative cases blocked duplicate object IDs, deletion of p2, a broken endpoint, an uninstalled template, an absent asset and raw markup. Integration checks launched the sample with duplicate and missing-reference fixtures and observed nonzero exits before any render directory was created.
- The [v0 fixture](../packages/contracts/fixtures/router.v0.json) illustrates migration because there is no documented deployed predecessor. The timing fixture has a synthetic checksum. The test catalog covers only the router. Full templates and measured layout remain separate phases. Public review includes synthetic files and sanitized results only.
- Creator QA follows the [root instructions](../README.md#phase-11-scene-approval). Expect the duplicate ID at object index 1 and broken anchors at animation indices 1 and 2 after deleting p2. Hold if a broken input passes, either anchor is missing or encoding starts for an invalid plan. Recommend acceptance after review. Phase 1.2 awaits authorization.

### 2026-12-31 · Phase 0.3 accepted

The creator accepted [195de01](https://github.com/nzaman7878/narratoon-ai/commit/195de012d64d53f9301520f25e9ce87e98047560) on [PR #4](https://github.com/nzaman7878/narratoon-ai/pull/4) and authorized Phase 1.1. No phone or human narration results were supplied. These checks remain unverified. Merge remains separate.

### 2026-12-31 · Phase 0.3 delivery · Awaiting phone review

Branch `phase/0.3-playback` from `64a4911`. Commit subject `feat(prototype): export a multilingual phone playback benchmark`. Added the timed internet fixture, SVG composition, Devanagari font, local speech trial, benchmark CLI and tests. Shared WAV and browser setup with 0.2. Updated npm files, README, technical index and dashboard. No application screens changed.

From the repository root, a clean cached `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm test` (10/10), `npm run check` and `npm run sample` passed. On Windows 11 x64, six CPU cores and about 15.3 GiB usable RAM, `npm run benchmark` used SwiftShader and software H.264. The first English run starts a fresh worker process with existing OS caches. Warm repeats the same work. An initial render stopped for an undetermined reason. A second failed media validation. Sampling now tolerates transient browser files. Explicit BT.709 fixed the full-range pixel format mismatch.

| Trial | Export (s) | First frame (s) | Detection (ms) | Worker peak (MiB) | Run disk growth peak (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| English cold | 164.7 | 23.4 | 10.3 | 1159 | 125 |
| English warm | 163.3 | 21.8 | 11.9 | 851 | 104 |
| Hindi | 169.0 | 24.9 | 9.8 | 957 | 110 |
| Hinglish Roman | 165.5 | 23.6 | 9.1 | 799 | 110 |
| Hinglish mixed | 157.4 | 13.2 | 8.9 | 753 | 104 |

- Sampled worker RSS excludes browser and encoder children. Separate process-tree sampling observed up to 2.36 GiB summed working sets, which may count shared pages twice. See [measurement limits and playback steps](../README.md#phase-03-phone-playback-benchmark). Results describe one workstation. Raw counters, generated media and recordings stay local.
- Five 64-second exports passed full decoding and stream checks at 1080 × 1920, 30 fps, H.264 and 48 kHz mono AAC. The two English files matched byte for byte. The two Hinglish versions had identical encoded speech and cue positions. Caption panel visibility matched every frame in each file.
- Phrase starts were within one frame of the fixed synthetic schedule, below the proposed 200 ms threshold. The detector looks for energy within known slots. It cannot recognize words or validate free-form narration. Manual windows intentionally include silence. The largest end difference was 42 frames (1.4 seconds) on Hindi phrase 13. See the local offsets for individual end differences.
- `npm run benchmark -- --preview --recorded --manual` passed with disposable 64-second WAVs in the clean copy. All three PCM tracks matched after import. Four half-size previews took 14.1–17.4 seconds each while another render ran. Missing WAV input failed as expected. Removed the disposable checkout.
- **Hold acceptance for phone review.** Synthetic speech is robotic. Human speech and phone playback remain unverified. Play English, Hindi and both Hinglish scripts on a phone, checking Maya, the number two, DNS, IP, the final word, timing and glyphs. Report only version, timestamp and symptom. Do not publish private evidence. Phase 1.1 remains planned.

### 2026-12-31 · Phase 0.2 accepted

The creator accepted [c86a87b](https://github.com/nzaman7878/narratoon-ai/commit/c86a87b3d074635b426ffcf692df3bf0dbaed7cd) on [PR #3](https://github.com/nzaman7878/narratoon-ai/pull/3) and authorized Phase 0.3. The sample used synthetic narration. Phone review remains part of 0.3. No merge authorized.

### 2026-12-31 · Phase 0.2 delivery · Awaiting creator review

- Branch `phase/0.2-sample` from `daceca7`. Commit subject `feat(prototype): animate the router example from a timed fixture`. Updated the README, plan, npm dependencies, TypeScript config, worker media tools and tests, and the React/SVG fixture in `packages/visuals/src`. No application screens changed.
- Windows x64, Chrome, Node 22.19.0, npm 11.6.0, Remotion 4.0.553 and its bundled FFmpeg tools. A clean staged copy passed `npm ci --offline --ignore-scripts --no-audit --no-fund` with cached packages, `npm test` (6/6) and `npm run check`. MongoDB remains optional until 2.1.
- From the repository root, `npm run sample` produced a 3.5-second 1080 × 1920 H.264 clip at 30 fps with mono 48 kHz AAC. Inspected decoded frames 44, 45, 73, 101 and 102. The packet appears with the second caption on 45, reaches the server on 101 and clears with the caption on 102. The synthetic voice sounds robotic.
- Tested the recorded input path using a disposable WAV made from the synthetic fixture. All 168,000 PCM samples matched before AAC encoding. Missing, malformed, silent, short and overlong inputs failed. Human narration and phone playback were not tested. No Gemini calls, recordings, generated video or private QA artifacts are included in the commit.
- Creator QA follows the [sample instructions](../README.md). Check for early movement, a stale caption or a clipped last word. Report frame numbers only. Remove the relevant ignored render directory after review. Recommend acceptance for prototype timing if playback matches. Phase 0.3 needs a separate decision.

### 2026-12-31 · Phase 0.1 accepted

The creator accepted [a588bde](https://github.com/nzaman7878/narratoon-ai/commit/a588bde8f53db1a562aded56bb4362f2603b03b9) on [PR #1](https://github.com/nzaman7878/narratoon-ai/pull/1) and authorized Phase 0.2. No additional deferrals. Merge remains separate.

### 2026-12-31 · Phase 0.1 delivery · Awaiting creator review

- Branch `phase/0.1-workspace` from `a0b4517`. Commit subject `chore(workspace): establish local TypeScript tools and startup checks`. The creator authorized 0.1 and per-UI design approval. No application UI or Stitch changes.
- Added seven npm workspace manifests, root npm and TypeScript configuration, lockfile, worker diagnostics and tests. Updated the README, technical index and this plan. Local privacy review covers tracked and staged content and outgoing history before publication.
- Windows, Node.js 22.19.0, npm 11.6.0. From a clean staged copy without Gemini settings, `npm ci --offline --ignore-scripts --no-audit --no-fund` passed with a warm cache. `npm test` passed 4/4 including synthetic settings, missing tools, runtime and temporary storage cases. Removed the disposable copy.
- `npm run check` passed in both workspaces. Node and temporary storage passed. Gemini stayed disabled. FFmpeg and ffprobe were unavailable for 0.2 and mongod for 2.1. No rendering, database or live provider checks ran.
- Creator QA follows the [root setup instructions](../README.md). Expect four passing tests and workspace readiness with missing commands named. Hold for unexpected failures, sensitive output or enabled AI. Recommend acceptance after review. Phase 0.2 remains planned.

### 2026-12-31 · Initial Stitch review · Awaiting creator review

Reviewed the live canvas after dashboard commit `d500178` on `docs/phase-review-plan`. This was a read-only sample of D00.01 and D01.01–D01.05. No stable export, palette or frame has been approved.

- D01.05-Q keeps local creation and access to an earlier approved version visible offline. D01.04-A correctly says downloaded copies remain on disk.
- Align the D00.01 delete example with D01.04-A so it distinguishes project files from downloaded copies. Correct the narration field error that asks for a topic or teaching notes. Resolve the 2 px focus ring in the component sheet against the 3 px design brief.
- Before approval, verify Cancel receives initial focus, check narrow layouts at 320 px and 200% zoom, and test keyboard access, contrast and reduced motion. These checks remain open. No application tests ran.

Append a record for each delivery, fix, extra verification and decision. Preserve prior results. A commit cannot contain its own final hash. In the first entry identify the branch and commit subject, then send its SHA in the handoff and record that SHA in the next update. Link the exact accepted implementation or fix SHA when closing.

```text
Date / phase ID / delivery, fix, check or decision
Status / branch / base SHA / previous review SHA / PR link if available
Goal / changed files / Stitch version and frames / exclusions
Setup changes / repository-relative paths / commands with placeholders / synthetic fixtures / cleanup
Public repository check / staged files and outgoing history / sanitized evidence only
Automated and manual checks / expected vs observed / pass, fail, blocked or not run
Creator QA steps / correct result / failure signs / evidence to return if it fails
Finding or requested check ID / reproduction / impact / resolution / regression evidence
Assessment / known risks / recommendation to accept or hold
Creator decision / accepted SHA and date / agreed deferrals / permission to start next ID
```

## Controls across phases

A contract change includes a migration example, reader compatibility test and updated fixture. A template change increments the registry version and invalidates dependent segments. A provider change requires fresh eligibility and listening checks. Keep rendering concurrency low on constrained hardware and release alignment resources before rendering. Track peak memory, temporary storage and elapsed time before making hardware claims.

Keep Atlas synchronization, cloud backup, accounts, billing, social publishing and background music outside this plan. The MVP ends at 5.2. Phase 6.1 requires a separate decision to expand scope.
