# Narratoon · Stitch design handoff

[Implementation plan](../docs/IMPLEMENTATION-PLAN.md) · [Interaction requirements](../docs/UI-UX-SPECIFICATION.md) · [Compare palette suggestions](palettes.html)

[Open the screen-by-screen prompts](stitch-prompts/README.md) or [use the offline copy tool](stitch-prompts/picker.html). Start with D00.01, then design one screen at a time. The [complete Stitch prompt](STITCH-PROMPT.md) remains the reference for the full workflow.

**D00.01, D01 and Oxblood & Vellum approved on 2027-01-01.** Later screens still need creator approval. Exclude green from buttons, selection, focus, charts and status indicators in the app.

## How to hand off the design

Use the connected Stitch MCP project or dated exports supplied by the creator. Record a stable version for each review. Store approved shareable exports under `design/stitch/<version>/`, using screen IDs below as filename prefixes. Keep private drafts in ignored `design/private/`. Never add tokens, signed URLs or real project content. Include screenshots, component states and layout notes. Treat generated code as a design reference.

| ID | Screens and states to review together | Status |
| --- | --- | --- |
| D00.01 | Shared components and correction sheet | Approved with R2 |
| D01 | Library, empty state, filters, project menu and deletion confirmation | Approved with R2 |
| D02 | Idea, notes, brainstorming, manual path, provider disclosure | Approved |
| D03 | English, Hindi, Hinglish, Roman and mixed captions, voice previews and recording fallback | Approved |
| D04 | Storyboard, scene editing, assets, pronunciation, timing and recording import | Approved |
| D05 | Progress, cancel, quota, retry, unavailable media and recovery | Approved |
| D06 | Preview, revision panel, translation confirmation, version history and conflicting saves | Approved |
| D07 | Export, previous approved download, missing or damaged master | Approved |
| D08 | Storage, backup, restore, offline and low disk space | Approved |
| D09 | Extension templates and SFX mixer, reserved for Phase 6 | Pending |

## R2 design drafts

On 2027-01-01 the following six draft frames were added to the existing Narratoon Studio 01 canvas. Find them by the exact names below. Keep the project link and unapproved exports private. Use the original desktop, tablet and mobile frames alongside these additions. The table records design intent. Testing and reviews are paused.

| Stitch frame | Intended behavior |
| --- | --- |
| D00.01-R2 — Component corrections — Desktop | Use a 3 px wine focus ring with a 2 px paper gap and an inverse on dark surfaces. Pair the narration field with “Enter narration for this scene.” Include mixed-script input, distinct save and version states, and the safe delete default. |
| D01.01-R2 — Empty — 320 | Create video opens a blank idea. The internet example opens the same form prefilled. Show this state only when the local library loads successfully and has no projects. |
| D01.02-R2 — Library — 320 | Wrap the five filters. Keep Generating v03 and Download approved v02 available together. Clearing an empty filter restores All. Open resumes the last saved step. |
| D01.03-R2 — Actions — 320 | The project menu opens a bottom sheet. Rename focuses the title. Enter saves a nonblank name and Escape restores it. Explain a disabled download when there is no approved version. Return focus to the menu trigger. |
| D01.04-R2 — Delete — 320 | Focus Cancel first. Separate Delete project. Explain that active work stops and local project files and versions are removed. Downloaded copies stay on disk. On failure keep the project and provide a retry. |
| D01.05-R2 — Recovery — 320 | Show Retry and Check local setup for an unavailable service. Restore the prior filter after recovery. Keep the distinct offline state from D01.05-Q for an available local library without internet access. |

Use the original 1440 and 390 layouts as the main references. At 1024 px use two project columns with the same controls. Below 760 px use one column. At 320 px allow 16 px side padding, multiline titles and wrapped filters with 44 px targets. Preserve a clear keyboard focus path and suppress nonessential motion when requested. These are specifications. Frame dimensions, wrapping, zoom, contrast, keyboard behavior and motion have not been verified.

## D02 and D03 Studio 01 drafts

On 2027-01-01 Stitch created 22 frames in the private project. Find the ten names below with the suffixes “— Desktop” and “— Mobile”, plus “D02 — Variants” and “D03 — Variants”. The creator approved both groups in Oxblood & Vellum. Layouts and interactions remain unverified.

| Frame | Interaction and return path |
| --- | --- |
| D02.01 — Idea | Create video opens a blank topic. The library example fills the same fields. Keep topic, audience and optional notes when switching modes. Explain missing requirements beside the disabled action. Preserve over-limit text and focus the first error from the summary. |
| D02.02 — Brainstorm | Help me choose a topic opens a drawer. Focus the refinement field. Ask for detail on broad subjects and request sources for conflicting notes. Use this idea fills and focuses the topic, preserving notes and language. |
| D02.03 — Disclosure | Before the first Gemini request, explain free-tier data use and identify only the content involved. A voice sample sends the sentence and voice. Continue resumes the original action once. Manual keeps the draft local. Cancel returns to the trigger. |
| D02.04 — Planning | Lock repeat submission, announce the stage and allow cancellation. Success opens Storyboard. Keep the draft on failure. Offer retry for connection failures, later retry for quota, editing for refusals and manual entry for unreadable output. |
| D02.05 — Manual | A title and explicit language open a blank storyboard with Add first scene. Keep optional notes and recording guidance. Hide remote actions and skip provider requests. |
| D03.01 — Language | Start unselected on first use. Identify a remembered choice on later projects. Update the sample before narrator selection. Never infer the video language from notes, browser or voice. |
| D03.02 — Hinglish | Start with Roman. Switching to Mixed changes captions only. Offer Review captions without changing existing audio or timing. |
| D03.03 — Narrator | Compare compatible voices using the same sentence. Starting a sample stops the previous one. Distinguish loading and cached playback. Keep Use my recording available. |
| D03.04 — Voice unavailable | Retain language and script. Offer recording per scene. Show Choose another voice only if a compatible alternative exists. |
| D03.05 — Change narrator | From Preview, compare voices and focus Cancel. Cancel restores the original. Change voice preserves words, regenerates audio and retimes captions and animation in a new revision. Keep approved v02 available through final review. |

At 1440 × 1000 use a centered 1200 px grid with a 7-column form, 5-column portrait sample and 24 px gap. At 1024 px keep both columns with 24 px margins, wrapping rows before reducing target sizes. Below 760 px stack the form and sample. At 390 × 844 use bottom sheets. At 320 px stack choices and actions with 16 px margins and vertical scrolling above the keyboard. Keep the sample upright and preserve mixed-script line height.

Use arrow keys within radio groups. Trap focus inside overlays, close on Escape and restore the trigger on dismissal. Keep the R2 focus ring, 44 px targets and text status when motion is reduced. See the [individual briefs](stitch-prompts/README.md) for sample copy and secondary states.

Phase 2.5 covers manual input, limits, language samples and recording choice. Remote actions, voice generation and revision handling remain in later phases.

## D04 Storyboard drafts

On 2027-01-01 Stitch reported 18 new frames in the private project. Each name below has a Desktop and Mobile version. Two companion boards describe alternate states. The creator approved all 18 frames on 2027-01-01. Assistant testing and reviews remain paused.

- **D04 — Editing variants** covers one-second autosave, offline work, failed saves, recovery of both conflicting drafts, restoration as a new draft, undo, broken visual links, asset substitution and changed caption meaning.
- **D04 — Audio and approval variants** covers upload and reimport, invalid clips, alignment failure, timing and line-count errors, and links from blocked approval to the controls that need attention.

Studio 01 uses the approved Oxblood & Vellum palette. Start with D04.01 for a new manual project or D04.02 for a populated example. The remaining views follow scene 03 of “How does the internet work?” through visual editing, narration, timing and approval. These are design intentions. The [screen briefs](stitch-prompts/README.md) contain the detailed requirements.

| Frame | Action and result |
| --- | --- |
| D04.01 — First scene | Start manually opens a Hindi storyboard with no scenes. Add first scene offers Hook, Labeled diagram, Process flow and Takeaway. Choosing a template creates scene 01 and focuses its narration. |
| D04.02 — Overview | Select a numbered thumbnail to expand the scene and update the portrait. Keep title, audience, objective and full narration accessible. Duplicate or move the scene using buttons or drag. Offer Undo after removal. |
| D04.03 — Visual editor | Select the router to edit its label, size, position, connector and phrase link within this scene. The packet travels from router to server. Replace asset opens the picker for the selected slot. |
| D04.04 — Asset picker | Search the compatible local assets. If none match, inspect a labeled shape before applying it. Cancel returns focus to Replace asset without changing the object. |
| D04.05 — Narration | Keep speech, pronunciation hints and caption text separate. Focus a phrase to highlight its linked object. If a caption changes the meaning, offer Update narration or Revert for that phrase alone. |
| D04.06 — Recording | Browse or drop a WAV or MP3. After validation, show the measured duration, playback controls, Replace, Remove and Adjust timing. Keep the written script when a clip needs replacement. |
| D04.07 — Timing | Align “Router aapki request” at 100–1500 ms and “server tak bhejta hai.” at 1500–3400 ms in the 3.5 s clip. Start packet motion at the second phrase. A start at 1450 ms overlaps by 50 ms. Jump to the boundary and correct it before saving. |
| D04.08 — Approval | Keep the summary inside Storyboard. Approve & generate video freezes v03 with 8 scenes, Hinglish in Roman script and an estimated 01:12 duration. Preserve approved v02. Later edits create a separate draft. |

At 1440 × 1000 use a 200 px rail, flexible scene editor, 320 px sticky portrait and 24 px gaps within 1360 px. At 1024 px collapse the rail into a scene selector first. Below 760 px stack the editor and preview and move drawers into bottom sheets. At 390 × 844 and down to 320 px, wrap actions and timing fields, keep 16 px margins and leave the focused field above the keyboard.

Keep 44 px targets and the R2 focus ring. Escape closes a sheet and returns focus to the trigger. Support keyboard movement and numeric timing alongside drag and tap. Keep text status and the selected phrase visible with reduced motion.

Phase 2.6 covers scene authoring, local asset selection, draft saves, conflicts and restoration. Recording and timing controls follow in Phase 2.7. The approval design describes the later transition into generation.

## D05 generation and recovery drafts

On 2027-01-01 Stitch reported 16 new frames on the private canvas. Each of the seven frame names below has a Desktop and Mobile version. Two additional boards cover alternate states. The creator approved these designs on 2027-01-02. Testing and reviews remain paused.

- **D05 — Recovery variants** covers cancellation, browser reconnection, worker restart, temporary rate limits, unavailable voices and a video four seconds below the minimum.
- **D05 — Media variants** covers low storage, missing artwork, unreadable recordings, invalid timing and interrupted saves. Each state identifies the failed step, preserved work and a recovery action.

Use the approved Oxblood & Vellum project bar and keep Preview active. D04.08 starts the job. Keep Download approved v02 separate from work on v03. Only a verified result can advance to preview, and export still requires the creator’s final approval. The [screen briefs](stitch-prompts/README.md) describe each state.

| Frame | Trigger, action and destination |
| --- | --- |
| D05.01 — Progress | After storyboard approval, show Preparing scenes, Creating narration, Timing visuals and captions, Rendering video and Checking output. Announce the active stage and measured counts. Return to library keeps the job running. Edit a new draft leaves its input frozen. |
| D05.02 — Cancel | Focus Keep generating in the confirmation. Escape returns to the trigger. Confirming cancellation preserves the storyboard, draft and approved export. A late provider response cannot replace them. Offer Return to storyboard after the job stops. |
| D05.03 — Resume | Reopening a project reconnects to the same job. After a local restart, show the last verified step and retained clips as the worker resumes. Avoid a second submission. |
| D05.04 — Daily quota | Show saved scenes and wait for a user-initiated retry. Offer Continue manually or Return to library. Reserve a countdown for a temporary limit with a known delay. |
| D05.05 — Provider rejection | Identify the affected scene without quoting its text. Edit scene focuses that scene in Storyboard. Continue manually keeps the existing draft. Never retry a rejected request automatically. |
| D05.06 — Duration | Compare 01:34 with the 01:00–01:30 target. Link to the longest scenes for narration edits or recording replacement. Adjust only silent gaps or the final hold, at most 250 ms each and 2 seconds total. Preserve speech speed and content. Changed wording requires approval. |
| D05.07 — Validation failure | Name the failed output check, explain what was retained and keep v03 unavailable for export. Offer Retry validation when safe or Return to storyboard. |

At 1440 × 1000, pair an upright schematic with the stage list in a centered 1200 px grid with 24 px gutters. At 1024 px shrink the schematic first. Below 760 px lead with the status and next action. Use a bottom sheet on mobile. At 390 × 844 and down to 320 px, wrap actions within 16 px margins and preserve 44 px targets. Keep text and symbols visible with reduced motion. Announce stage changes without moving keyboard focus.

Phase 2.8 covers local generation and recovery. Provider quota and rejection designs also support Phase 3.4. Their presence here does not enable remote calls.

## D06 Preview and D07 Export drafts

On 2027-01-02 Stitch reported 20 new frames on the Studio 01 canvas. The brief pairs each state below with a **Desktop** (1440 × 1000) and **Mobile** (390 × 844) layout. These notes describe the intended interactions. The creator approved both sets on 2027-01-02. The private canvas holds the editable designs.

**Phase 2.9** covers playback, approval of the validated master, file verification and downloads. Translation, conversational changes and revision rendering belong to Phases 4.1–4.3. Backup management belongs to Phase 2.10.

| Stitch frame | Intended behavior |
| --- | --- |
| D06.01 — Full preview | Jump to Scene 03 at 00:18 of 01:12. Keep the upright 9:16 player clear of the eight markers, playback, seek, sound and full screen controls. Show the timing summary, Revise and Approve for export. One approval opens D07.01. |
| D06.02 — Draft preview | Play the low-resolution draft while the full video renders. Explain why approval is disabled. Start the validated master at 00:00 for a fresh viewing. |
| D06.03 — Revise | Choose Entire video or Scene 03. Send proposes a change without applying it. Keep the selected scene and recent changes visible. |
| D06.04 — Compare | Show the router label at both sizes with identical narration and timing. Keep changes opens a new preview for approval. Discard preserves the existing version. Spoken changes return to Storyboard. |
| D06.05 — Translation | Confirm Hindi to Hinglish in Roman script. Preserve the original and its recordings. Offer manual translation, identify clips needing replacement and return to Storyboard before creating speech. Focus Cancel first. |
| D06.06 — History | Distinguish the current draft, failed v03, approved v02 and superseded v01. Show parentage, language, time and changes. Compare or restore a child draft without overwriting history. |
| D06.07 — Save conflict | Underline differences between local and saved phrases. Preserve both copies, confirm reload and block approval until resolved. Return focus to the affected scene. |
| D07.01 — Approved MP4 | Download the exact reviewed v03 file with burned-in captions. Show how-the-internet-works-v03.mp4, 01:12, 1080 × 1920, 30 fps, H.264 + AAC and 14.8 MB. Repeated downloads reuse the same bytes. Back to edit creates a draft. |
| D07.02 — Damaged export | Show v03 metadata and an unavailable player if the checksum fails. Block that download. Offer Restore backup or Rebuild and review. Only offer Download approved v02 separately if verified. |

**D06 — Revision variants** covers clarification, stale proposals, changed speech, caption script, restoring a child draft, failed saves and recovery after reconnecting. **D07 — Download variants** covers checking the file, repeated downloads, missing or altered files and an unavailable earlier export.

Keep the Oxblood & Vellum shell through both steps. At 1024 px narrow the scene list. Below 760 px stack the player and controls, use sheets for dialogs and keep actions above the keyboard. At 320 px wrap the filename and stack both versions of conflicting text.

## D08 Storage and backup drafts

The creator approved all 14 D08 frames on 2027-01-02. The Studio 01 brief uses the Library header and four local tools tabs. The project stepper stays out of these screens. Each state pairs a 1440 × 1000 Desktop layout with a 390 × 844 Mobile layout. These notes describe the design intent.

| Stitch frame | Intended behavior |
| --- | --- |
| D08.01 — Setup | Check local services, database, rendering tools and fonts. Show the media folder by friendly name. An unavailable optional aligner leaves manual timing available. Retry only the affected check. |
| D08.02 — Storage | Break down disk usage by project. Separate originals, pinned assets, timings and approved exports from rebuildable cache. Confirm before clearing 1.2 GB. Preserve downloaded copies. |
| D08.03 — Low space | Show 3.0 GB required and 2.1 GB available. Review storage leads to cleanup. Recheck capacity before returning to the paused render. Keep approved v02 safe. |
| D08.04 — Create backup | Choose the project and local destination. Include metadata, plans, original media, pinned assets, timings, approved exports and a checksum manifest. Exclude credentials and rebuildable cache. Report success only after verification. |
| D08.05 — Restore backup | Preview the project and inventory before restoring to a separate project. A failed integrity check blocks restore and offers Choose another backup. Open the new project only after verification. |
| D08.06 — Diagnostics | Show stage, revision, elapsed time, reused scenes, retries, error category and a safe next action. A recoverable alignment issue links to manual timing. Keep prompts, recordings, paths and raw logs private. |

**D08 — Storage variants** distinguishes internet loss from a local service interruption. It includes setup repairs, cache confirmation, partial cleanup and the return to a paused job after a successful space check.

**D08 — Backup variants** separates copying from verification. It covers retry, insufficient space, rejected archives, isolated restore and verified completion.

Keep Oxblood & Vellum and use numeric labels with hatching for storage categories. At 1024 px narrow the supporting notes. Below 760 px stack content and use bottom sheets. At 320 px wrap tabs and controls. Focus Cancel first in cleanup confirmation and return focus to the trigger on dismissal.

## Approval checklist

- [ ] Link each screen to a reviewed desktop and narrow layout. Include intermediate sizing rules and a 320 px check.
- [ ] Define typography, spacing, surfaces, icons, focus, disabled, error and success treatments. Include keyboard navigation, reduced motion and mixed-script samples.
- [ ] Check text contrast and control boundaries for the selected palette. Distinguish statuses with words and symbols.
- [ ] Walk through PRD flows A–G, confirm the two approval points and resolve omissions.
- [ ] Record the creator’s explicit approval below before implementing any screen. If the design changes, record the new version and affected IDs before updating code.

| Version or export | Stitch references | Selected colors | Creator decision and date | Affected phases |
| --- | --- | --- | --- | --- |
| 2027-01-01 Studio 01 + R2 | D00.01 and D01.01 through D01.05 including R2 | Oxblood & Vellum | Creator approved 2027-01-01 | 2.4 and shared controls |
| 2027-01-01 Studio 01 | D02.01–05 and D03.01–05, both sizes and variants | Oxblood & Vellum | Creator approved 2027-01-01 | 2.5 and later related controls |
| 2027-01-01 Studio 01 | D04.01–08, desktop and mobile, both variants boards | Oxblood & Vellum | Creator approved 2027-01-01 | 2.6–2.8 |
| 2027-01-01 Studio 01 | D05.01–07, desktop and mobile, Recovery and Media variants | Oxblood & Vellum | Creator approved 2027-01-02 | 2.8 |
| 2027-01-02 Studio 01 | D06.01–07 and D07.01–02, both sizes and both variants boards | Oxblood & Vellum | Creator approved 2027-01-02 | 2.9 and related Phase 4 screens |
| 2027-01-02 Studio 01 | D08.01–06, both sizes and both variants boards | Oxblood & Vellum | Creator approved 2027-01-02 | 2.10 |
