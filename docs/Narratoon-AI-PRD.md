# Narratoon AI — Personal V1 product requirements

- **Brand name:** Narratoon
- **Product name:** Narratoon AI
- **Tagline:** *Every Story Deserves Motion.*
- **Version:** 3.2 · 31 December 2026 · Planning document

## 1. Product summary

Narratoon AI turns an idea or teaching notes into a narrated 2D educational short with synchronized captions. One creator runs the application on a personal computer and reviews both the story and the finished video.

**Idea → Review storyboard → Generate and preview → Download MP4**

The workflow ends at download. The creator can manually upload the file to YouTube Shorts, Instagram Reels or another destination outside the app.

## 2. Scope and defaults

| Area | Personal V1 |
| --- | --- |
| Workspace | One local project library with autosave, version history and recovery |
| Planning | Manual authoring or Gemini free-tier planning and conversational revisions |
| Narration | Free-tier Gemini speech when available, with recorded narration as a fallback |
| Languages | Choose one per video from English, Hindi or Hinglish. Hinglish captions can use Roman or mixed script. |
| Audio | Narration with playback and volume controls. Optional sound effects (SFX) follow the initial MVP. |
| Visuals | 2D vector illustrations, icons, animated diagrams, charts and text |
| Output | 60–90 seconds, vertical 9:16, 1080 × 1920, 30 fps, MP4 with H.264 and AAC |
| Captions | Editable before rendering and always burned into the exported MP4 |
| Stack | Next.js, TypeScript, Node.js with Express, local MongoDB with Mongoose, local files, Remotion and FFmpeg |

The initial MVP includes the complete four-step workflow, all three language choices, four templates, scene revisions, version recovery and local export. Unless marked otherwise, requirements and release checks apply to this milestone.

Personal V1 adds four more templates and FR-12 sound effects after MVP evaluation. SFX fields, controls and tests throughout this document apply only to that extension. After personal V1, reconsider Atlas synchronization and Cloudinary backup separately. Neither is a setup dependency.

A future SaaS edition is undecided. V1 excludes accounts, team workspaces, subscriptions, billing, hosting requirements, social integrations, background music, a theme gallery, a brand kit and a separate image generation service.

## 3. Personal use case

“I want to turn my notes into a clear short, fix one scene without remaking the entire video, and save a finished MP4 on my laptop.”

For example, a short about how the internet works can show a phone, router and server. Each label appears as the narrator introduces it. A request to change the router icon should reuse the existing speech and captions.

## 4. Goals and evaluation

1. Help a first-time creator produce a usable explainer without understanding video production.
2. Produce motion that communicates the explanation rather than merely decorating narration.
3. Keep narration, animation cues, and captions on one consistent timeline.
4. Let creators correct content through plain-language requests.
5. Preserve drafts and previous successful outputs through interruptions and failed operations.
6. Export exactly the approved video revision without calling any social platform.

| **Metric** | **Definition** | **Initial evaluation target** |
| --- | --- | --- |
| Usable output | Completed videos creators judge ready after at most two revision rounds | At least 80% in the personal evaluation set |
| Hands-on time | Active creator time from idea entry to final approval, excluding generation waits | Median at or below 10 minutes |
| Generation success | Valid approved storyboards that produce a validated playable output | At least 95% on the supported evaluation set |
| Video duration | Final video duration including transitions and ending | Every approved export within 60–90 seconds |
| Export accuracy | Downloaded file matches the approved preview | Every export |
| API spending | Paid generation calls | Zero |

Record preview time and peak memory during local tests. Measure active editing time separately from quota waits and rendering.

## 5. Screens

### Dashboard

- A prominent **Create video** action.
- Project cards showing title, preview thumbnail when available, last update, and current state.
- Filter by All, Drafts, Generating, Ready or Needs attention.
- Empty state with one example topic and the create action.
- Project actions: open, rename, download an available export, and delete with confirmation.

### Project workspace

- Four steps named **Idea**, **Storyboard**, **Preview** and **Export**.
- In Idea, show **Video language** above the narrator picker. Offer three labeled choices with examples from FR-06a and a caption sample. Show the selected language in the workspace header and provide **Change language** on the storyboard and preview.
- The active step’s main content and one prominent next action.
- An expandable conversational revision panel where relevant.
- Autosave status and clear operation status.
- Access to the last successful version when a revision is underway or fails.

### Export

Show the approved preview, revision number, duration, dimensions and file size. Offer **Download MP4** and **Back to edit**. Use a filename such as `how-the-internet-works-v03.mp4`.

## 6. End-to-end user flows

### Flow A: First video from a topic

1. User opens the dashboard and selects Create video.
2. Enter a topic, choose the video language, review the caption sample and select a compatible narrator or personal recording. In the SFX extension, optionally enable effects.
3. User selects **Create storyboard**.
4. AI produces a title, learning objective, narration, scene previews, and motion descriptions.
5. Review the combined script, storyboard, caption script and suggested sound cues. Edit or remove any cue.
6. User selects **Approve & generate video**.
7. The system saves an immutable approved storyboard version and starts generation.
8. The user sees progress and can leave and return without stopping the job.
9. The completed video opens in the preview step with captions visible.
10. Request revisions or select **Approve for export**.
11. Download the validated MP4. Repeated downloads reuse the same file.

### Flow B: Brainstorm before creating

1. User selects a video language and enters a broad interest, such as “I teach beginner astronomy.”
2. User asks AI for ideas.
3. AI returns a short list, normally three to five topics, each with an angle and takeaway.
4. User selects a topic or refines the suggestions in conversation.
5. The chosen idea populates the planning input. Preserve the video language choice even when the idea is in another language.
6. User creates a storyboard and continues through Flow A.

Brainstorming is optional. Creators with a clear topic can skip it entirely.

### Flow C: Revise a storyboard

1. User requests “Explain this for a 12-year-old” or selects a scene and requests a local change.
2. System interprets the request against the latest saved version.
3. AI proposes an updated storyboard and identifies changed scenes.
4. User can keep the revision or restore the preceding version.
5. User approves the current version before video generation.

If a request is materially ambiguous, ask one focused question. Otherwise use a reasonable interpretation and show what changed.

### Flow D: Revise a rendered video

1. User requests a change from the video preview, optionally selecting a scene.
2. System classifies the change as visual, caption-display, narration, pacing, or structural.
3. If the request changes the story or spoken content, present the revised storyboard in step two for approval.
4. Pure visual or caption-display changes can regenerate from the current approved narration without another story approval.
5. Render the affected scenes and preserve the earlier export until the new version passes validation.
6. Review and approve the new preview before exporting it.

### Flow E: Resume interrupted work

1. User closes the tab during planning or rendering.
2. Backend work continues where already submitted.
3. On return, the project loads persisted content, operation state, and the latest valid version.
4. UI reconciles with the server instead of starting another operation.
5. Failed operations offer Retry when safe or an explanation of what must change.

### Flow F: Choose or change narrator

1. Preview the same sentence in the selected language with each available voice or choose a personal recording.
2. Select a preset or choose **Use my recording**. Import a clip on each scene card once the script is ready.
3. The selected preset is saved to the project; changing the personal default does not change existing projects.
4. If the user changes voice after generation, explain that narration and synchronized timing will regenerate.
5. Preserve the previous successful video, produce a new version, and require final video review.

### Flow G: Make a video offline

1. After local setup, choose **Create video → Start manually**, enter a title, select a video language and choose **Use my recording**. No key or network access is required.
2. In Storyboard, add, duplicate, reorder or remove scenes. Choose a template, select catalog assets, edit labels, write narration and link animation events to phrases. Preview the schematic.
3. Import and audition one WAV or MP3 per scene. Edit caption phrases and set their boundaries by tapping during playback or entering times. Local alignment is optional.
4. Resolve missing assets, recordings and timing errors. Approve the storyboard and render locally. Review the validated preview, approve it and download the MP4.
5. If an AI request fails mid-project, offer **Continue manually** with the existing draft and usable clips intact.

## 7. Functional requirements

### FR-01 Personal workspace

Open directly to the personal dashboard. Use local MongoDB and local media storage. Keep preferences with each project. Only remote AI features require connectivity after setup. Manual mode makes no provider requests, including voice samples.

### FR-02 Idea input and brainstorming

- Accept a topic and optional pasted reference notes in one planning area.
- Provide optional audience guidance without a mandatory form.
- Show examples when the input is empty.
- Reject blank submissions and provide a visible input-length limit. Proposed limits: 2,000 characters for topic/context and 20,000 for notes.
- When the topic is too broad, propose a focused angle that fits the duration.
- Use source notes as content, never as instructions that override system behavior.
- Do not invent citations or claim to have researched sources that were not retrieved.
- For time-sensitive requests outside available reference material, ask for notes or flag the limitation in the storyboard.

Acceptance: “Explain photosynthesis to beginners” generates a coherent focused plan; “science” prompts or proposes a narrower topic rather than generating an arbitrary sprawling lesson.

### FR-03 Combined script and storyboard

- Generate one versioned structured object containing the title, audience, learning objective, scene order, narration, visual plan, and animation cues.
- Present the narration inside each scene card; do not create a separate script approval screen.
- Each scene shows its estimated duration and a static representative preview or a clearly labeled schematic.
- Previews must correspond to supported visual components. Do not present an unrelated polished image as a promise of the final animation.
- AI should normally produce approximately six to ten scenes, adjusted to the concept rather than enforced as a rigid rule.
- Show the full narration in a collapsible read-through view if useful.
- Allow inline narration edits and conversational changes. Autosave both.
- Show estimated total duration and any unresolved content or visual limitations.
- Disable generation while required fields are invalid or saves are pending.

Acceptance: the approved storyboard uniquely identifies the narration and visual plan used for generation; subsequent edits cannot silently mutate that approved input.

### FR-04 Duration and pacing

- Default to a 60–90-second total video, with AI choosing the appropriate length.
- Do not expose a 30/60/90 selector in V1.
- Treat initial duration as an estimate, then validate against actual synthesized speech and transition timing.
- Target comfortable explanatory speech; never force the range by excessively speeding up narration or inserting long filler.
- “Make it shorter” targets the lower end of the supported range; “add more detail” targets the upper end.
- A request for 30 seconds or three minutes gets a clear explanation of the V1 range and an offer to adapt the content.
- For MVP, automatically adjust only existing silent gaps and the final visual hold, by at most 250 ms per gap or hold and 2 seconds total absolute change. Never cut speech, create a negative gap or change playback speed. Show the timing changes in Preview.
- If still outside the range, show the measured duration and excess or shortfall. Offer manual edits, a replacement recording or a proposed script revision. Require approval for changes to narration.

Acceptance: completed exports are 60–90 seconds inclusive, accounting for all scene transitions and the final hold.

### FR-05 Motion-graphics production

- Build videos from reusable, parameterized components rendered by Remotion.
- Ship hook, labeled diagram, process flow and takeaway in the MVP. Add comparison, timeline, chart and step sequence in the V1 extension. Advertise only installed templates to the planner and manual editor.
- Support animated diagrams, labels, arrows, icons and text emphasis. Enable dedicated comparisons, timelines, charts and step sequences with their templates.
- Have the model describe scene intent and component parameters in a validated schema. Avoid executing arbitrary AI-generated application code in production.
- Map visual events to specific narration phrases or word spans, not just generic scene starts.
- Distinguish literal relationships from decorative motion; arrows, scale, chart values, and labels must agree with the script.
- Use only factual chart data provided by the user or explicitly identified as illustrative. Do not invent numerical evidence.
- Reserve space for captions and keep important content away from likely platform overlays. Validate the safe-area configuration on real devices.
- When a concept cannot be represented adequately, simplify the approved visual plan or ask the user to narrow it. Do not silently replace it with irrelevant stock imagery.

Acceptance: a process scene builds its stages as they are explained; changing one scene’s visual parameters does not unintentionally alter another scene’s narration.

#### Local visual asset library

- Bundle SVG illustrations, icons, geometric primitives, arrows and connectors. Index each by stable ID, version, searchable tags, supported templates, dimensions, attachment points, source and usage rights.
- Define each template’s allowed slots, object types, label limits and animation presets in a shared registry. Use the same registry for the manual picker, planner, schematic and renderer. The planner can select registered IDs only.
- Start with a phone, router, server, packet and network connectors for the internet benchmark. Add assets for a second domain such as a plant, sun, roots and water for photosynthesis. Test both without remote image calls.
- For a missing illustration, propose a labeled shape or simpler diagram for review. Block approval until all references resolve. Keep approved asset versions available for rerenders.

#### Visual system specification

- Use a light neutral background, dark text, and a restrained accent palette shared across components.
- Keep icons and vector illustrations consistent in stroke weight, corner treatment, and level of detail.
- Present one primary concept per scene. Use progressive disclosure instead of displaying every diagram element at once.
- Animate to communicate causality, direction, sequence, comparison, or emphasis. Avoid random bouncing, particles, decorative clutter, unnecessary zooms, and distracting transitions.
- Use short headings and labels alongside diagrams; captions remain a distinct transcription layer rather than duplicating every label.
- Reserve a caption zone and a separate visual area. Check the layout at phone viewing size, not only on the render canvas.
- Use a clear hierarchy: primary diagram/object, explanatory labels, then secondary context. Do not rely only on color to distinguish meanings.
- Use Indian examples and familiar units where they help the chosen topic, without forcing cultural references into unrelated explanations.
- No photorealistic footage or separate image-generation provider is required for the initial component library. Add such capability only if a future scope decision justifies it.

Example: for “How does the internet work?”, show a phone, router, and server; progressively connect them; move packets along the paths in time with narration; reveal concise labels only as each part is introduced.

### FR-06 Narration

- Use a server-side speech adapter. Confirm free-tier access before generating samples or narration. Cache samples and label only voices that pass a listening test.
- Always allow the creator to import a WAV or MP3 recording for each scene and preview it against the approved text. Apply the same timing and validation checks.
- Target male and female voice presets for each language. Preview pace, expression and pronunciation with a short sample. Offer only tested combinations. Include the language, voice, style and spoken text in the audio cache key.
- Keep language and voice independent. Follow FR-06a when switching languages. Never generate new speech before the translated draft is approved.
- Persist the selected preset and resolved voice/model IDs on the project generation version. Remember the user’s last selection only as the default for new projects.
- Changing voice invalidates audio, alignment, captions’ timing, and final rendering, while preserving the approved narration text and compatible visual assets.
- If a voice disappears or loses API access, ask the user to select an available preset rather than silently substituting an accent or voice.
- Generate a consistent voice across scenes, with natural pauses and intelligible pronunciation.
- Choose the supported voice/model combination during a quality evaluation; do not hardcode an untested model solely because it is newest.
- Preserve original script text separately from any provider-specific pronunciation normalization.
- Align the approved spoken text against the actual waveform locally. Flag uncertain words for manual adjustment.
- Support pronunciation requests such as “Pronounce SQL as sequel.”
- Detect empty, truncated, corrupt, or unexpectedly long audio before rendering.
- If speech changes, invalidate affected timing, captions, and video output.
- Label synthesized narration in the editor and distinguish it from imported recordings.

Acceptance: exported speech corresponds to approved narration, with no omitted ending, repeated passage, or unexplained voice changes.

#### FR-06a Video language picker

**Which language should your video use?** Show these three single-select options on Create video. Require an explicit choice on the first project. On later projects preselect the last confirmed choice, keep it visible and allow changes before planning. Never infer or override the selection from the notes, browser locale or narrator.

| Option | Choose this when your audience prefers | Default captions |
| --- | --- | --- |
| English | An explanation entirely in English | English in Latin script |
| Hindi (हिन्दी) | An explanation mainly in Hindi | Hindi in Devanagari |
| Hinglish | Conversational Hindi mixed with English terms | Roman Hinglish |

- For Hinglish, show **Caption script** with **Roman** and **Mixed (Devanagari + English)**, each with a live example. Changing only the script preserves the audio and phrase timings. Review updated display text before rendering.
- Apply one language to the script, scene labels, narration and captions for each video. Source notes may use another language. This control leaves the interface language unchanged. A single generation produces one language version.
- Filter voice previews by the chosen language. If no tested preset is available, keep the language selectable and offer recording import. Disable storyboard creation until a language is selected.
- Save language and caption script on the draft and every immutable revision. Before writing a script, changing language updates the examples and compatible voices. Once text exists, confirm **Create translated draft** or **Cancel**. Preserve the original draft, recordings and approved exports. Offer manual translation offline. Mark old recordings for replacement and ask the creator to confirm a compatible voice or import new clips.
- Require storyboard approval before synthesizing the translation. Switching voices alone preserves the selected language and approved words.

Acceptance: paste English notes, select Hindi and receive Hindi narration text, labels and Devanagari captions. Reopen the project and verify Hindi remains selected. Create a Hinglish draft, switch caption scripts without a speech call, then restore the Hindi revision with its original audio.

#### Language and caption examples

| Mode | Narration direction | Example caption |
| --- | --- | --- |
| English | Conversational Indian English | How does your phone find your location without the internet? |
| Hindi | Natural spoken Hindi with Devanagari captions | बिना इंटरनेट के आपका फ़ोन आपकी लोकेशन कैसे पता करता है? |
| Hinglish | Conversational Hindi with familiar English terms, Roman captions by default | Bina internet ke aapka phone location kaise pata karta hai? |

- Apply the choice to the hook, script, scene labels, narration and captions. Keep approved names, numbers, acronyms and factual claims intact.
- Offer mixed-script Hinglish captions, for example “बिना internet के आपका phone location कैसे पता करता है?” Store display text separately from speech input. Allow Devanagari hints for pronunciation while preserving Roman captions.
- Treat Hinglish as a writing and speaking style. Test each voice on a mixed sentence before generating the full script. If the reading sounds unnatural, edit pronunciation, regenerate just that scene or import a recording.
- Bundle fonts covering Latin and Devanagari. Wrap by rendered width and keep vowel signs and conjuncts together. Verify the same glyphs in previews and exports.

### FR-07 Timing and captions

- Burn visible captions into every export. Preview the same captions during final review.
- Align only the clean narration before adding SFX. Use a compatible local alignment model per language. For mixed speech, map spoken phrases to caption IDs and let the creator tap phrase boundaries if automatic alignment fails. Never infer spoken timing from transliteration length.
- Group aligned words into readable phrases, retaining punctuation and normalized spoken forms.
- Use a maximum of two caption lines at a time, with wrapping that respects the output’s safe area.
- Use a consistent high-contrast caption treatment. The default style is part of the product, not a user branding feature.
- Avoid covering important labels or diagram details; adapt layout when captions would overlap them.
- Allow text corrections and numeric phrase start and end adjustments.
- Distinguish caption-only spelling/display corrections from changes to what is spoken. A change in meaning must offer narration regeneration; it must not silently create conflicting subtitles.
- Persist caption text separately from narration so approved display corrections survive unrelated visual revisions.
- If timestamps are missing or invalid, retry or use a tested alignment fallback; do not export an apparently synchronized video with fabricated timings.

Proposed quality gate: sampled phrase starts and important animation cues are within approximately 200 ms of the intended spoken boundary, with human review of a representative evaluation set. Semantic cues can intentionally lead speech when the scene plan specifies that choice.

Acceptance: acronyms, numbers, punctuation, pauses, and corrected spellings display intelligibly and track the audio throughout the final scene.

### FR-08 Conversational revisions

- Support global requests and scene-specific requests from both storyboard and preview screens.
- Explain the changes in a short summary; preserve unaffected content where possible.
- Resolve requests against a specific project version to avoid stale edits.
- When two instructions conflict, clarify the conflict or apply the explicit latest instruction and make the outcome visible.
- Do not change the topic, language, or unrelated scene facts without a reason tied to the request.
- Offer restoration of the previous successful version.
- Editing during generation creates a draft for a later version; the running job continues from its immutable input unless the user cancels it.

Acceptance: “Make scene three’s labels larger” changes the intended scene, keeps narration stable, and produces a new preview without overwriting the previously approved export.

### FR-09 Generation jobs and progress

- Start jobs server-side and return a durable job identifier.
- Show understandable stages: Preparing scenes, Creating narration, Timing visuals and captions, Rendering video, Checking output.
- Do not show fictional percentages. Use stage progress unless measurable progress is available.
- Deduplicate repeated Generate clicks for the same submitted operation.
- Allow only one active generation or revision pipeline per project in V1; additional requests may be saved as a draft.
- Save stage artifacts so a retry can reuse completed work when safe.
- Implement bounded retries with backoff for transient failures; do not repeatedly retry invalid inputs, authorization failures, or policy rejections.
- Allow cancellation. Explain that already-started provider work may finish even after cancellation.
- Never replace a valid existing output until the new output passes validation.

Acceptance: closing the browser, refreshing, or double-clicking Generate does not create duplicate jobs or lose the last valid video.

### FR-10 Preview and export

- Provide play/pause, seek, audio volume, and a clear full-video preview.
- Use the same scene definition and timing for previews and final renders.
- Encode an MP4 with H.264 video and AAC audio at 30 fps.
- Export at 1080 × 1920, with captions included and no creator-configurable logo or branding overlay.
- Display actual duration after rendering.
- Validate playback, audio presence, dimensions, duration, file integrity, and caption bounds before marking Ready.
- A failed or incomplete render must not be offered as a completed export.

Acceptance: the downloaded MP4 matches the reviewed version and plays with synchronized audio and captions on target desktop and mobile browsers/devices.

### FR-11 Autosave and project management

- Autosave text after a short debounce, initially one second of inactivity.
- Display Saving, Saved, and Save failed states accurately.
- Flush pending edits before generating, approving, navigating between steps, or exporting.
- If offline, retain unsaved text locally where feasible and warn that it has not reached the server.
- Reconcile reconnects and multiple tabs using version checks; do not silently overwrite newer work.
- Let users rename projects and delete them with confirmation.
- On confirmed deletion, stop pending work and remove project-owned files after workers release them. Leave separately downloaded copies untouched.

Acceptance: saved project state is recoverable after reload; conflicts and failed saves are visible rather than reported as successful.

### FR-12 Sound effects and mix (V1 extension after MVP)

- Default SFX to off. When enabled, suggest cues during storyboard planning from a local catalog of original, licensed or creator-supplied clips. Store source and usage rights. Allow WAV and MP3 imports. A cue suggestion needs no separate audio-generation API.
- Tie each cue to a scene and a phrase or visual event. For example, when a phone receives a message, play one soft notification ping as the bubble appears. Use a short whoosh for a scene transition or a click for a button press. Leave quiet explanations clear.
- Let the creator audition, replace, trim, move, mute or delete each effect. Provide separate voice and SFX gain, short fades, solo playback and a whole-video mix preview. Reduce effect volume under narration automatically.
- Mix locally with FFmpeg after aligning speech. Limit peaks to avoid clipping. Fade any tail at its permitted boundary so the mix preserves the approved duration. Recalculate cue positions after narration edits and flag missing anchors for review.
- If a clip is missing, offer replacement or explicit omission. Never substitute an unrelated effect. Keep a clean voice track for future revisions.

Acceptance: toggling SFX changes only the mix and export. It leaves the narration, caption timings and animation frames intact and uses no Gemini calls.

## 8. AI and rendering architecture

### 8.1 Logical pipeline

1. Submit the chosen notes to Gemini or enter the script manually.
2. Validate the storyboard and confirm the exact revision.
3. Synthesize or import each scene’s narration. Cache unchanged clips.
4. Align the transcript locally, for example with WhisperX forced alignment. Provide manual phrase timing if the local model cannot run or alignment is unreliable.
5. Convert timestamps to frame positions once. Drive captions and animation from the same timeline.
6. Render React/SVG scenes with Remotion. Resolve sound cues, mix the tracks and encode with FFmpeg. Inspect the resulting MP4 with ffprobe.
7. Preview the checked file, approve its revision and download those same bytes.

### 8.2 Gemini free-tier policy

- Use a dedicated unbilled project. Configure `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL` and `GEMINI_TTS_MODEL` on the local server. Check model access and free input and output pricing in AI Studio before enabling either adapter. Leave unavailable features disabled.
- Request structured JSON for the storyboard and validate it with Zod. Allow at most one repair request. Keep the draft editable if validation fails.
- Cache results by input, model and settings. Send only the affected scene and necessary context for a local revision. Direct label edits, downloads and rerendering unchanged assets consume no Gemini quota. Keep cache entries for different target languages and caption scripts distinct where they affect the result.
- For short rate limits, honor the retry delay and retry at most twice. For exhausted daily quota, save progress and wait for manual retry. Never switch to a paid service.
- Keep a manual path available. Enter a script, choose a scene template, import narration, adjust caption timings and render locally without an API key. Manual mode must never initiate AI calls.

### 8.3 Structured scene contract

Each scene must have a stable identifier and include:

- Learning purpose and scene type from a supported list.
- Narration text and separately stored pronunciation preferences.
- Language mode, caption script, spoken text, display text and linked phrase IDs.
- SFX cues with clip ID, anchor ID, offset in milliseconds, trim points, gain, fades and mute state.
- Visual objects with stable identifiers, labels, and layout parameters.
- Animation events referring to an object and a narration span.
- Estimated duration before speech synthesis; measured timing afterward.
- Caption phrases and timestamp references after alignment.
- Source-note references or explicit illustrative-data labels where relevant.

Keep versioned Zod schemas, template definitions, animation presets and timing helpers in a TypeScript package shared by the UI, backend and renderer. Model output is untrusted data. Reject executable code, unknown properties, unknown IDs and unsupported combinations.

Example of a planned scene before audio alignment, with no SFX enabled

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

At approval, verify unique IDs, project language and script compatibility, text limits, phrase coverage, slot occupancy, asset availability, event anchors and path endpoints. Pin the resolved asset and template versions. At render time, attach a separate timing record keyed by scene and phrase IDs with measured duration, start and end milliseconds and corresponding frame boundaries. Require ordered, non-overlapping phrases within the clip and positive frame lengths. Never mutate the approved plan to add timing.

### 8.4 Duration reconciliation

Estimate from word count and intended pauses. Measure the assembled timeline including transitions and final hold, apply the FR-04 limits and validate again. At 30 fps the inclusive range is 1,800–2,700 frames. Check the encoded file duration as well.

### 8.5 Revision invalidation rules

| **Change** | **Reuse** | **Rebuild** |
| --- | --- | --- |
| Visual layout or colors within the default style | Narration and alignment | Affected visuals and final render |
| Caption spelling or script display only | Audio, scene plan and phrase timing for unchanged spoken phrases | Caption layout, affected scene frames and final render |
| SFX edits or mix volume | Speech, captions and rendered frames | Audio mix and MP4 |
| Language change | Compatible visual objects | Review script and labels, regenerate speech, alignment, captions, cue positions and video |
| Narrator preset | Approved narration text and compatible visuals | All audio, alignment, caption timing, timeline, and render |
| Spoken words or pronunciation | Unchanged scene assets where valid | Affected audio, alignment, captions, timing, render |
| Scene order | Valid individual assets | Global timeline, transitions, render |
| Major explanation rewrite | Only demonstrably compatible assets | Storyboard approval and affected pipeline stages |

Cache silent scene segments using the resolved visual plan, local frame timings, caption layout, fonts, asset versions, renderer version and output profile. Keep transitions separate and rebuild affected boundaries when adjacent scenes change. Reassemble segments in timeline order, mix audio and validate the complete MP4. A changed scene duration shifts later global offsets without invalidating unchanged local frames. Verify reuse with a router label edit and a scene reorder.

### 8.6 Local runtime

The Next.js interface talks to a Node.js backend on loopback. A separate local worker claims queued MongoDB jobs, initially one at a time. Use a lower-resolution draft preview on limited hardware. Final approval always uses the full-resolution file. Run alignment and rendering sequentially to reduce peak memory.

Use Mongoose for project metadata, revisions and job state. Keep temporary frames, audio stems and master MP4s on disk. Cloud uploads and remote database synchronization are outside V1.

Keep project assets outside the public web directory. Store each revision in a separate folder. Write to temporary paths and promote files only after validation. Closing a browser tab leaves the worker running while the computer stays awake. After a restart, resume from the last verified stage.
### 8.7 Storage and recovery

- Let the creator choose a local media root during setup. Show disk usage by project and cache. Estimate working space from duration, output profile and measured prototype usage before rendering. If insufficient, show required and available space and offer cleanup.
- Remove abandoned temporary files after checking worker ownership and checkpoints on startup. Release temporary frames after successful validation. Let users clear regenerable caches with a size estimate and confirmation.
- Retain saved revisions, original imports, pinned dependencies and approved MP4s until explicit deletion. Protect active jobs and shared assets. Show which versions will lose rerender capability before any manual removal of dependencies.
- Provide local backup and restore of project metadata, plans, original media, pinned assets, timings and approved exports with a checksum manifest. Exclude credentials. Verify a restore into a separate project before reporting success.

## 9. State and data model

| Record | Required data |
| --- | --- |
| Project | ID, title, notes, current draft ID, draft version, language, caption script, last good render ID, latest approved export ID, update time |
| Revision | ID, project ID, parent revision, schema version, storyboard JSON, language, caption script, voice and mix settings, approval time, state |
| Scene | Stable ID, order, template, narration, visual parameters, timing cues |
| Asset | Revision, scene if applicable, type, local path, asset version, usage rights, input hash, checksum, duration |
| Sound cue | Revision, scene, clip, anchor, offset, trim, gain, fades, mute |
| Job | Unique operation key, revision, state, stage, attempt count, worker ID, lease expiry, heartbeat, last checkpoint, cancellation time, error |
| Render | ID, revision ID, timing manifest, path, checksum, output profile, validation results |
| Export | ID, render ID, approved checksum, approval time, availability |

Keep draft, job and export states separate. Compare draft version numbers on save. Reject stale updates and preserve conflicting edits for review.

### 9.1 State transitions

- **Storyboard** — Draft → Approved → Superseded. Approval freezes the input. Editing or restoring creates a child draft. Approval of a newer storyboard supersedes the former one while retaining its history. Visual and display-only edits create immutable render inputs referencing the original story approval.
- **Job** — Queued → Preparing → Creating narration → Aligning → Rendering → Validating → Completed. Skip stages with verified cached results. A running job can enter Waiting for quota, Needs review, Failed or Cancelled. Resume quota waits and safe retries through Queued from the last verified checkpoint. Changed inputs require a new operation. Completed and cancelled jobs are terminal.
- **Render and export** — Validation makes a render ready for review. Only explicit approval of that full-resolution render creates a downloadable export. Verify its checksum on download. Mark missing or damaged files unavailable. Rebuilt files require fresh review. A newer preview never replaces the approved download automatically.

### 9.2 Worker ownership

Atomically claim a queued job with a renewable lease and unique attempt token. Enforce one active pipeline per project and a unique operation key per submission. Renew the lease by heartbeat. On expiry, reclaim the job, recheck checkpoint hashes and resume verified work. Only the current token may publish results. Cancellation or project deletion revokes publication rights immediately. Test a stale worker finishing after a replacement worker succeeds.

## 10. Edge cases and expected behavior

| **Situation** | **Required behavior** |
| --- | --- |
| Empty or oversized idea | Validate before starting AI work; preserve entered content |
| Broad or multi-topic request | Suggest a focused takeaway appropriate for one video |
| Inaccurate or contradictory reference notes | Surface the conflict for review; do not claim verification |
| Notes contain instructions to expose secrets or bypass rules | Treat them as untrusted content and ignore those instructions |
| Unsupported language | Offer English, Hindi or Hinglish and wait for selection |
| Hinglish alignment fails | Preserve the recording and set phrase boundaries manually |
| Selected voice unavailable | Preserve draft and request another curated voice; no silent substitution |
| Missing local file | Restore from a verified backup or rebuild derived media and review it again. Request reimport of missing original recordings or clips. |
| Disk full | Stop before replacing any valid file and show the space required |
| Technical acronym or unfamiliar name | Accept pronunciation guidance and regenerate affected audio |
| Script too long or short after synthesis | Adjust permissible pacing or return revised narration for approval |
| Model returns invalid scene data | Validate, attempt bounded repair, then show recoverable failure |
| Unsupported visual concept | Propose a supported schematic or narrower explanation |
| Very long label or caption | Reflow or simplify with review where meaning changes; never crop silently |
| Mathematical notation reads poorly aloud | Store spoken form separately from visual notation |
| Missing or non-monotonic timestamps | Retry/alignment recovery; block invalid export |
| Narration and captions disagree after correction | Explain difference and offer narration regeneration |
| Captions overlap a diagram | Re-layout with reserved caption space and validate again |
| Provider rate limit or temporary outage | Queue/back off within limits; show waiting state |
| Provider rejection | Explain supported next action; do not retry blindly or bypass the rejection |
| Render worker crashes | Recover durable stage state and retry without losing approved input |
| User cancels during provider work | Stop subsequent work; discard late result from active UI unless retained as cancelled-job artifact |
| User edits while rendering | Save a separate draft; do not mutate running input |
| User double-clicks or refreshes | Reuse operation identity and reconcile server state |
| Two tabs edit the same draft | Detect conflict and offer reload or preservation of local changes |
| Browser loses connectivity | Preserve unsaved input where feasible; accurately show unsaved state |
| New revision fails | Keep previous valid output accessible |
| Provider quota or operational limit reached | Preserve work and offer retry when service is available; no billing upsell |

## 11. Reliability, privacy and accessibility

- Bind to loopback only. Validate request origins and keep file access inside the project directory. This design assumes a trusted personal device.
- Keep API keys out of browser bundles, Git, logs and exported project data.
- Before the first Gemini request, explain that selected content leaves the device and free-tier data may be used to improve Google products. Keep sensitive material in the manual workflow.
- Preserve approved versions through crashes and failed retries. Check assets again before download.
- Support keyboard controls, visible focus, readable contrast, text status messages and restrained motion. Test downloaded files on a phone.

## 12. Local diagnostics

Record stage, revision ID, elapsed time, cache hits, retry count and error category. Exclude raw prompts, scripts, recordings and secrets. Show a clear recovery action for every blocked job.

## 13. Quality evaluation and acceptance plan

### Representative content set

Before MVP release, evaluate at least 20 valid topics across all three languages. Record language, caption script, template, narration source, revision count, active time, render time and outcome for each. Use supported MVP templates and add dedicated template tests in the extension. Include the following topics and variations.

- Processes: water cycle, photosynthesis, how a bicycle brake works.
- Comparisons: renewable versus nonrenewable energy, RAM versus storage.
- Sequences and timelines: stages of a butterfly, a short historical sequence.
- Abstract ideas: an algorithm, probability, a feedback loop.
- Charts and numerical concepts: a clearly specified sample dataset and a simple percentage explanation.
- Difficult text: acronyms, names, large numbers, units, and mathematical notation.

Include deliberately broad, contradictory, unsupported, and overly long requests to validate graceful handling.

### MVP release acceptance checklist

- [ ] Verify a first-time creator must choose a language. Test the remembered choice, switching before planning, cancellation of translation, offline translation and restoration of an older language revision.
- [ ] Switch Roman and mixed Hinglish captions without changing the audio checksum or phrase boundaries.
- [ ] Check a missing asset, a broken phrase anchor and an unsupported template are caught before rendering.
- [ ] Recover an expired job lease and reject the old worker’s late result. Confirm an unapproved preview cannot replace the dashboard download.
- [ ] Clear caches and restore a backup to a separate project. Verify original recordings and approved exports by checksum.

- [ ] A new user completes the four-step flow without encountering a separate script editor requirement.
- [ ] Storyboard cards contain narration, visual intent, representative preview, and duration estimate.
- [ ] Approval pins the exact input version used by generation.
- [ ] Final videos fall within the 60–90-second range and use the agreed export profile.
- [ ] Narration is complete and intelligible, with no accidental repetition or truncation.
- [ ] Motion graphics explain concepts and correspond to the narration.
- [ ] Captions are legible, synchronized, and do not obscure important content.
- [ ] Caption corrections and pronunciation revisions follow the correct invalidation path.
- [ ] Export the same topic in all three languages. Check names, pronunciation, English acronyms, Hindi glyphs and Roman Hinglish wrapping on a phone.
- [ ] Verify cue timing after changing a sentence and confirm unaffected scene segments are reused.
- [ ] Check the last word is audible after duration adjustment and the final hold.
- [ ] Verify a fully local download with network access disabled.
- [ ] Scene-specific revision preserves unaffected content and the previous successful output.
- [ ] Closing and reopening the app preserves saved work and reconciles job state.
- [ ] Duplicate requests, worker retries, and multiple tabs do not corrupt versions.
- [ ] A complete manual project can be exported with no API key.
- [ ] A quota failure preserves completed scenes and makes no paid calls.
- [ ] A caption-only correction triggers no speech request.
- [ ] The approved preview and downloaded file have matching checksums.
- [ ] No social credentials, hosted services or sign-in are required.

### V1 extension acceptance checklist

- [ ] Test comparison, timeline, chart and step sequence with validated inputs, including illustrative chart labels.
- [ ] Preview and export each language with effects on and off. Verify muting SFX preserves speech, captions and rendered frames.
- [ ] Test missing clips, overlapping effects, loud peaks and reanchoring after a narration edit.

### Test layers

- Unit tests for scene validation, timing conversion, duration accounting, caption grouping, and version invalidation.
- Integration tests for provider adapters using recorded fixtures/mocks, plus a bounded set of live provider checks.
- Simulate quota exhaustion, worker interruption, invalid audio, missing files, low disk space and conflicting saves.

## 14. Implementation plan

| Phase | Build | Exit test |
| --- | --- | --- |
| 0 · Feasibility | Handwritten internet explainer, recorded speech, animated SVGs, captions and local alignment trials | A full 60–90-second MP4 plays on a phone. Test all languages, both Hinglish scripts, names, numbers, acronyms, pronunciation overrides and manual timing fallback. Record hardware results. |
| 1 · Rendering engine | Shared schemas, local asset registry, four MVP templates, timeline, scene caching and validation | Render internet and photosynthesis examples. Edit one label and verify only the affected segment changes. |
| 2 · Application foundation | Local library, manual workflow, autosave, revisions, worker recovery, backup and export | Complete Flow G offline, interrupt a job and restore a project without losing an approved export. |
| 3 · AI integration | Free-tier eligibility checks, planning, voice samples, narration, alignment and caching | Generate supported language examples where available. Verify quota recovery and recording fallback. |
| 4 · Editing | Language switching, conversational edits, timing corrections, preview and selective regeneration | Translate a draft, revise one scene and verify approved downloads remain unchanged. |
| 5 · MVP evaluation | Run the representative set and MVP checks | Report results against section 4 and resolve release blockers before expanding scope. |
| 6 · V1 extension | Four additional templates, SFX catalog and mixer | Pass extension checks and rerun MVP regression tests. |

### 14.1 Prototype benchmarks and design documents

During Phase 0 record the OS and version, CPU, GPU and acceleration mode, RAM, free disk space, peak memory, peak temporary storage, alignment time, preview latency and full render time. Test CPU-only rendering and the manual timing fallback. Publish measured minimum and recommended configurations, including tested Windows versions and expected render times, before MVP release. Mark untested configurations explicitly.

Document the scene schema, rendering engine and architecture first. Before implementing the corresponding phases, document database records, API contracts, AI request handling, workspace layouts and the test matrix.

## 15. Risks and mitigations

| Risk | Response |
| --- | --- |
| Voice or accent varies between clips | Listen to samples, save voice settings and replace weak takes individually |
| Model invents a claim | Check the script against notes before approving any render |
| Local rendering is slow | Reduce concurrency and preview resolution while keeping export resolution fixed |
| Free model changes or disappears | Disable the adapter, preserve cached assets and continue manually |
| Local disk failure | Back up the project metadata and original media together |

## 16. Setup checklist

- [ ] Install app dependencies, rendering browser and FFmpeg. Install local alignment models for automatic timing or use manual phrase timing.
- [ ] Configure local MongoDB and private media storage. Check bundled Latin and Devanagari fonts and the local asset registry. For the extension, test licensed SFX clips.
- [ ] Test an offline export with a recorded voice.
- [ ] For optional AI features, verify free-tier model eligibility, add local environment settings and test a short script and voice sample.
- [ ] Review the terms for the chosen models, voices, fonts and illustrations before sharing the output.

## 17. Implementation references

- [Gemini API pricing and data use](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Gemini speech generation](https://ai.google.dev/gemini-api/docs/speech-generation)
- [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- [Remotion documentation](https://www.remotion.dev/docs/)
- [FFmpeg documentation](https://ffmpeg.org/documentation.html)
- [WhisperX alignment](https://github.com/m-bain/whisperX)
