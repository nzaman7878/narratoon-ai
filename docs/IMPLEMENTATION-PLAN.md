# Narratoon AI · Delivery plan

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · [Stitch handoff](../design/README.md)

**Current checkpoint — awaiting the complete Stitch design.** No implementation phase has started. Work on one phase at a time. Start Phase 0 only after the creator approves the whole design and authorizes implementation.

## Before Phase 0

1. Prepare Git, [design files](../design/README.md), a tracked [.env.example](../.env.example) and an ignored local `.env`. Use no credentials for planning. Confirm the target GitHub repository and base branch before pushing. Keep local work local until a remote is agreed.
2. The creator directs the UI/UX in Stitch. Use Stitch MCP when connected, or review the creator’s exported screens and specifications. Cover the full workflow, responsive layouts, error states and later V1 controls. Keep extension controls out of the MVP build.
3. Review the complete set together. Record the exact Stitch version or dated export, approved palette, component states and screen references in the design handoff. Resolve gaps before coding. The old interactive demo illustrates flow only. Exclude green throughout the new UI, including success states.
4. Commit the approved handoff as `design: record approved Narratoon workspace and component states`. Record the approval and wait for the creator to start Phase 0. This checkpoint does not change PRD phase numbering.

## Review cycle for every phase

1. **Scope.** Start from the last accepted commit. Name the current phase, approved design references, affected files and acceptance tests. Check the working tree first and preserve unrelated edits. Create the single phase branch listed below from the accepted base.
2. **Build and verify.** Implement only that row. Self-review the diff, run applicable [test cases](TESTING-PLAN.md) and record blocked or unrun checks. For every UI change compare desktop and narrow screenshots with the approved Stitch frames. Request a design decision for uncovered behavior.
3. **Commit for review.** Stage only relevant files and review the staged diff. Commit the working phase using the suggested subject below. With a confirmed GitHub remote, push the branch and open one review pull request for the phase. Otherwise hand over the local branch and commit hash. Never include credentials, private recordings or generated masters.
4. **Pause for the creator.** Share the review record below. The creator can review code, exercise the app and run quality checks in parallel against the same commit. Keep that commit stable. Do not start the next phase while review is open.
5. **Fix and retest.** Reproduce each reported issue, add a regression check, fix it on the same branch and rerun affected tests. Commit separately, for example `fix(render): preserve captions after scene reorder`. Update the same pull request and hand over the new hash for another review. Preserve earlier commits so the creator can compare revisions.
6. **Close.** Advance only after explicit creator acceptance of the latest revision and resolution or agreed deferral of findings. Record the accepted hash and outstanding items. Merge through the agreed repository workflow once authorized. Start the next branch from that accepted base only when the creator gives the go-ahead. Passing tests or silence never count as approval.

| Phase branch | Suggested primary commit | Review focus |
| --- | --- | --- |
| `phase/0-feasibility` | `feat(prototype): render the multilingual internet explainer locally` | Playback, cue timing and measured resource use |
| `phase/1-rendering` | `feat(render): compile validated scenes and reuse unchanged segments` | T03–T05, T08 |
| `phase/2-foundation` | `feat(workspace): support offline creation, recovery and approved exports` | T01, T10, T12–T17, manual screens |
| `phase/3-ai` | `feat(ai): add optional planning and speech with manual fallback` | T02, T07, T11, T14, T18 |
| `phase/4-editing` | `feat(editor): add translation drafts and selective revisions` | T06–T09, T17 and full Stitch comparison |
| `phase/5-evaluation` | `test(mvp): record multilingual release and performance results` | T01–T18, all 20 topics and release decision |
| `phase/6-extension` | `feat(studio): add four scene templates and local sound effects` | T19–T20 and MVP regressions after separate extension approval |

### Review record

Use this in each GitHub pull request or local review handoff. Report the exact tested revision again after every fix.

```text
Phase and goal
Branch, base SHA, review SHA and pull request link if available
Approved design version and screen IDs
Changes and exclusions
Setup, run commands, sample inputs and expected results
Test IDs, commands, results, skipped checks and reasons
Screenshots or local evidence paths
Creator findings, reproduction steps, fix SHAs and retest results
Decision — awaiting review / changes requested / accepted
Accepted SHA, date and authorization to proceed
```

## Sequence and dependencies

The first milestone answers whether a local PC can create a convincing short. Build the evidence below in order. Each exit test uses a saved input and repeatable procedure. No phase is reported complete by this design.

| Phase | Build in order | Evidence required to proceed |
| --- | --- | --- |
| 0 · Feasibility | Handwrite an eight-scene internet explanation. Record speech, time phrases, animate one packet and export. Repeat with Hindi and both Hinglish scripts. | Full phone playback, measured cue drift, hardware and storage log, manual timing when alignment is unavailable |
| 1 · Rendering | Implement strict [contracts](SCENE-SCHEMA.md), asset registry and four templates. Build the [frame compiler](RENDERING-ENGINE.md), segment cache and validation. | Internet and photosynthesis fixtures pass. A label edit changes one segment. Invalid plans fail before encoding |
| 2 · Foundation | Implement [repositories](DATABASE-SCHEMA.md), private storage, [API](API-SPECIFICATION.md), one worker, manual editor, player and export. Add history, cleanup and restore. | Offline Flow G from a blank library, duplicate submission, crash recovery and verified restore |
| 3 · AI | Implement [provider adapters](AI-PIPELINE.md) with fixtures first, disclosure, capability checks, text validation, tested voices, alignment and recording fallback | Simulate quota and malformed output. Record separate live eligibility results per language. No paid calls |
| 4 · Editing | Finish [workspace interactions](UI-UX-SPECIFICATION.md), conversational proposals, translation forks, caption review and invalidation | Complete Flows A–F. Demonstrate a mixed-script edit with zero TTS and an unchanged prior export |
| 5 · MVP evaluation | Freeze registry, model settings and test inputs. Execute [release matrix](TESTING-PLAN.md) | Publish observed rates, timings, hardware profiles and unresolved defects. Require approval of release evidence |
| 6 · Personal V1 extension | Add comparison, timeline, chart and step sequence, then local SFX catalog, editing, ducking and mix | Verify chart provenance, rights and audio bounds. Repeat MVP checks |

## First implementation tasks

1. Establish the [workspace modules](ARCHITECTURE.md) and one shared TypeScript configuration. Pin dependency versions after the first successful local build. Document supported Node, MongoDB, browser and FFmpeg versions from that run.
2. Keep versioned example plans, licensed local assets and short original test recordings outside user project storage. Make a local render entry point accept a fixture and output directory. Return a manifest, validation report and MP4.
3. Use the router example for the first narrow test. At frame 45 the server appears and the packet begins moving. At frame 102 the caption ends. Verify the single scene before assembling the full story.
4. Benchmark CPU-only first. Run cold and warm renders, edit one label and repeat. Capture wall time by stage, peak memory, peak disk, cache hits, preview startup and final size. Compare automated alignment to hand marks.
5. If memory is excessive, reduce concurrency and release alignment before rendering. If automatic timing fails, keep phrase entry. If visuals are inadequate, expand the catalog or simplify the reviewed diagram before adding new templates.

## Change controls

A contract change includes a migration example, reader compatibility test and updated fixture. A template change increments its registry version and invalidates dependent segments. A provider change requires a fresh eligibility and voice check. UI changes include keyboard and narrow-screen checks. Keep timing, prior approvals, downloadable bytes and zero paid calls as regression gates.

Keep Atlas synchronization, cloud backup, sign-in, billing, social publishing and background music outside these phases. Defer hardware promises until measured. Retry and lease defaults, layout margins and input limits remain adjustable implementation proposals.
