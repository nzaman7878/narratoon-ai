# Narratoon AI · Scene and timeline contracts

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · [Phase 1.1 implementation](../packages/contracts/src/index.ts)

## Phase 1.1 boundaries

- `readDraft` permits partial v1 edits, including empty text and incomplete references. `readPlan` reads a complete shape. Only `approve` checks references against a supplied installed catalog and returns a separate snapshot of the template and asset versions. These functions do no I/O. Errors contain a code and field path. Treat all content as plain text, never executable markup.
- The [v0 example](../packages/contracts/fixtures/router.v0.json) is a synthetic compatibility fixture. It has a plan version, no scene versions and a phrase field named `caption`. The reader creates a new [v1 copy](../packages/contracts/fixtures/router.v1.json), adds scene versions and maps that field to `displayText`. It rejects unrecognized versions and conflicting fields. The original ID remains `scene_03` and the isolated example uses order 1.
- `validateTiming` takes an approved scene and [separate phrase measurements](../packages/contracts/fixtures/router.timing.json). The fixture uses an all-zero placeholder checksum, not a claim of media integrity. The sample gate checks the manual cue sheet against the prototype before encoding. Measuring and hashing actual media are separate tasks. This fixture uses whole millisecond durations at 30 fps.
- A word span uses zero-based, end-exclusive whitespace-delimited word indices in the original spoken phrase. The phrase-only manifest requires an explicit reviewed fallback for each such event, listed by animation index for that revision. Recheck after edits. Offsets apply before frame rounding. Same-frame reveals are visible to movement.
- The local registry supports hook, labeled diagram, process flow and takeaway. Approval checks required slots and path roles. Rendering requires the pinned template and asset versions. A missing illustration can be replaced with a labeled primitive only after explicit confirmation and fresh approval. Template version 1.2 retains measured captions and omits scene numbers from rendered headings. Assembly requires matching pins for the current template and each referenced asset. Sound cues and chart fields stay outside the MVP schema.

## Version 1

The shared TypeScript package owns strict Zod schemas. Use a partial editor shape for drafts, a complete plan for approval and a separate measured manifest for rendering. Unknown properties fail validation. The model supplies content only. Server code assigns or verifies IDs, resolves pins and creates timestamps.

| Field | Constraint |
| --- | --- |
| plan.schemaVersion | Literal 1. Reject newer versions. Migrate older copies before editing. |
| plan.title, audience, objective | Nonblank strings after trimming. Supply a visible general audience default. |
| plan.language, captionScript | english + latin, hindi + devanagari, hinglish + roman or mixed |
| plan.scenes | Nonempty ordered array, normally 6–10. Unique IDs and consecutive order from 1. |
| scene.id, order, purpose, template | Stable across edits, new ID on duplicate. Registry decides supported templates. |
| scene.language, captionScript | Equal to plan values. Caption script affects display only. |
| narration | Original text plus pronunciations array of {phraseId, written, spoken} scoped to one unambiguous occurrence |
| phrases | Unique local ID, spokenText and displayText. Ordered spoken text reconstructs narration after whitespace normalization, before pronunciation substitutions. |
| objects | Unique local ID, asset catalog key, slot, label. Optional registered size preset. |
| animations | Enumerated type, objectId, anchorPhraseId, optional offsetMs and optional word span inside that phrase. Path motion also needs from and to. |
| estimatedDurationMs | Positive integer. Never substitute it for measured speech. |
| sourceRefs?, illustrative? | References to stable note blocks. Require sourced or clearly illustrative numeric chart data in the extension. |
| soundCues? | Extension only. Each has id, clipId, anchorId, offsetMs, trimStartMs, trimEndMs, gainDb, fadeInMs, fadeOutMs and muted. |

## Planned scene

This is scene three from the PRD. It is a fragment of a longer video.

```json
{
  "schemaVersion": 1,
  "id": "scene_03",
  "order": 3,
  "purpose": "Show the router forwarding a request",
  "template": "process_flow",
  "language": "hinglish",
  "captionScript": "roman",
  "narration": {
    "text": "Router aapki request server tak bhejta hai.",
    "pronunciations": []
  },
  "estimatedDurationMs": 3500,
  "phrases": [
    {"id": "p1", "spokenText": "Router aapki request", "displayText": "Router aapki request"},
    {"id": "p2", "spokenText": "server tak bhejta hai.", "displayText": "server tak bhejta hai."}
  ],
  "objects": [
    {"id": "r", "asset": "network.router", "slot": "left", "label": "Router"},
    {"id": "s", "asset": "network.server", "slot": "right", "label": "Server"},
    {"id": "p", "asset": "network.packet", "slot": "path", "label": ""}
  ],
  "animations": [
    {"type": "reveal", "objectId": "r", "anchorPhraseId": "p1"},
    {"type": "reveal", "objectId": "s", "anchorPhraseId": "p2"},
    {"type": "move_along_path", "objectId": "p", "from": "r", "to": "s", "anchorPhraseId": "p2"}
  ]
}
```

## Registry and checks

| Template | Slots | Allowed behavior |
| --- | --- | --- |
| hook | hero, optional badge | reveal, emphasis |
| labeled_diagram | center, top, left, right, bottom | reveal, connect, emphasis |
| process_flow | left, optional center, right, optional path | reveal, connect, move_along_path, emphasis |
| takeaway | hero, optional summary | reveal, emphasis |

Each occupied slot accepts one compatible asset. Registry entries include version, tags, type, viewBox, dimensions, named ports, compatible slots, source, rights, integrity hash and bundled file ID. A connector needs two distinct visible endpoints. Resolve reveals before movement at the same frame. Hide objects until their first reveal or motion. Enforce path endpoints in the same scene. Reject unsupported IDs, raw SVG, code, external URLs and arbitrary CSS. Suggest labeled primitives when an illustration is unavailable. Confirm the replacement before approval.

Proposed initial limits are 48 grapheme clusters per label and 240 per caption phrase, subject to a stricter measured layout check. Reject a third caption line. Preserve conjuncts and vowel marks. Return errors with stable codes and field paths such as scenes[2].animations[2].to. When deleting a phrase list every broken anchor for repair. Renumber order without renaming surviving IDs.

## Measured fragment

```json
{
  "sceneId": "scene_03",
  "durationMs": 3500,
  "frameCount": 105,
  "phrases": [
    {"id":"p1","startMs":100,"endMs":1500,"startFrame":3,"endFrame":45},
    {"id":"p2","startMs":1500,"endMs":3400,"startFrame":45,"endFrame":102}
  ]
}
```

Attach clip checksum, alignment method, confidence or manual confirmation, dependency versions and global scene offset in the containing manifest. Local intervals are half-open. Validate coverage, order, positive lengths and bounds in both units. A missing word span requires a reviewed phrase anchor if only phrase timing is available. The example packet starts at local frame 45. See [frame arithmetic](RENDERING-ENGINE.md).


## Phase 1.3 timing

The [timing worker](../apps/worker/src/timing.ts) compiles one approved scene at global frame zero. The optional `sampleCount` records mono 48 kHz samples before padding. Compute whole milliseconds with ceiling division by 48 and frame count with ceiling division by 1,600 directly from samples. Legacy manifests without sample counts retain the whole-millisecond calculation. For example, 1,600 samples occupy one frame even though the duration rounds up to 34 ms. The existing [router manifest](../packages/contracts/fixtures/router.timing.json) can add `"sampleCount": 168000` without changing its frame count.

Each measured phrase may include `words` with one ordered local `{startMs, endMs}` interval per spoken whitespace token. Word spans use the first selected word's onset. A manually reviewed phrase fallback uses the phrase onset instead. The manual revision includes spoken text, language, pronunciations, phrase IDs and animations. Display-only edits preserve marks. Every new layout is measured from display text in the rendering browser.

The local adapter uses an exact normalized token match with a provisional minimum word probability of 0.85. Adjacent duplicate tokens, explicit pronunciation overrides, uncertain matches and unavailable models require manual marking. The threshold and language coverage have not been evaluated. Local model timestamps are recognition estimates. They are never extrapolated from caption length.
