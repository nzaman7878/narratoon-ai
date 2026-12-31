# Narratoon AI · Complete Stitch design prompt

**How to use** — Copy from “Design brief” through “Final review” into Stitch. If working in smaller batches, keep the brief, visual system and shared interactions in every request. Add the relevant D01–D09 sections and finish with the prototype paths. The palette is a design proposal for review.

---

## Design brief

Design the full high-fidelity, responsive web application **Narratoon AI** for one educator working on a personal computer. The creator turns a topic or notes into a narrated, captioned 2D educational short. They should be able to fix one scene without rebuilding the entire story. Make a careful, editorial production workspace that a first-time creator can use without knowing video terminology.

Open directly to **Library**. Inside a project there are exactly four steps, **Idea → Storyboard → Preview → Export**. Combine script and scene review. Two decisions matter most. The creator approves the story before generation, then approves the actual video before download. Show the difference between these actions clearly.

Design separate, named screens and connected interactive states. Keep the MVP (D01–D08) and later V1 extension (D09) in separate groups. Include the component library, visual tokens, interaction notes and linked flows. Where interaction cannot be represented directly, create paired before/after frames with the trigger, outcome and return destination. Use real interface copy and original vector diagrams. Avoid a marketing landing page, sign-in, billing, credits, team controls, analytics, publishing, platform integrations, music, theme picker or brand kit.

## Visual system — a contemporary print studio

Use the proposed **Oxblood & Vellum** direction. Think warm paper, precise typography, ink drawings and a single deep wine action color. Give generous space to the work itself. Make the active scene and the portrait preview the visual anchors. Keep supporting controls quiet.

**Zero green anywhere.** Exclude green, mint, teal, turquoise, sage, olive, lime, emerald and green-tinted neutrals. Apply this rule to icons, success indicators, charts, focus states, illustrations, thumbnails, waveforms, loading, native form accents and sample video frames. Draw a plant in ink with copper and oxblood leaves if needed. Use a checkmark with text for success. Do not add default green checks.

| Role | Proposed colors and use |
| --- | --- |
| Workspace and sheets | Warm vellum #F5EFE6 behind paper #FFFCF7. Use #EFE5D9 for recessed areas. |
| Type and contours | Ink #291D22 for headings and body, #69565D for supporting copy, #88737A for control boundaries, #DECEC4 for decorative rules only. |
| Primary action | Oxblood #78243B with paper text. Hover #601B2E, pressed #491324. Use one dominant filled action per decision area. |
| Selection and focus | Pale rose #EBD6D7 with ink label, wine outline and selected symbol. Use a 3 px #78243B focus ring separated by 2 px of paper. Invert on dark surfaces. |
| Accent | Brushed copper #CE9664 for fine details, packet motion and decorative lines. Never use it for small text on paper. |
| Status | Saved or approved uses an ink check and text. Working uses a moving ink stroke and stage name. Warning uses #794509 on #FFF0D7. Error uses #982D28 on #FCEAE6. Always add an icon and explanation. |
| Preview | Matte #291D22 surround outside the video, warm paper inside it, ink caption strip with paper text. Keep editor controls outside the exported frame. |

Use **Source Serif 4** at 36–44 px for the library title and major editorial headings, **Source Sans 3** at 16 px for form and body copy, 14 px for supporting labels and 18–22 px semibold for section headings. Use tabular digits for timecodes and counters. Pair with **Noto Sans Devanagari** at comparable visual weight with at least 1.5 line height. Preserve conjuncts, vowel signs and mixed-script baselines. Avoid wide tracking in Hindi.

Build a restrained wordmark using the product name and an original folded-page/play symbol. Use consistent 20 px line icons with 1.75 px strokes. Use a 4 px spacing base, 8–12 px control gaps, 20–24 px section padding, 8 px input corners and 12–16 px panel corners. Reserve shadows for overlays and floating controls. Avoid neon gradients, glass panels, excessive rounded pills, generic sparkle icons, decorative blobs, fake metrics and a card inside every card.

## Shared layout and interactions

- Produce 1440 × 1000 desktop and 390 × 844 narrow versions for each screen group. Show tablet reflow at 1024 px and stress-test 320 px, laptop height of 768 px and 200% zoom. Allow scrolling instead of shrinking text or clipping actions.
- Desktop uses a 64 px top bar, a centered content area up to 1200 px wide and a 12-column grid with 24 px gutters. Give the Idea form seven columns and its live sample five. The storyboard can expand to 1360 px with a compact scene index, central editor and sticky portrait preview. Collapse the index first, then move secondary tools into drawers. Below 760 px use one column and bottom sheets with safe-area padding. Keep the current step and primary action accessible when the keyboard opens.
- Library header contains wordmark, local storage access and Create video. Project header contains Back to library, editable project title, selected language, save state and Version history. Put the four-step indicator beneath. Label completed steps, the current step and why future steps are locked. Returning to a prior step preserves saved work. Keep the previous approved export accessible throughout.
- Use an action bar with Back, contextual guidance and the next action. Show why disabled actions are unavailable in visible text. Show estimated duration before rendering and measured duration afterward. Fixed output is 60–90 seconds, vertical 9:16, 1080 × 1920, 30 fps, MP4 with H.264 and AAC. No duration selector. Captions are always burned in.
- Autosave after one second idle. Show Saving…, Saved, Save failed with Retry, or Saved on this device · waiting to sync. Distinguish losing the local server from losing internet access. Flush pending changes before navigation, generation, approval and export. If a save fails, preserve input, explain the block and offer a local copy or retry.
- Use one expandable revision panel on Storyboard and Preview. Keep the selected scene visible. On narrow screens use a full-height sheet with sticky scope and action controls. Do not cover the player during playback.
- Use subtle 140–200 ms transitions for panels, selection and focus. Honor reduced motion. Use labeled controls, 44 px minimum targets, logical Tab order, arrow keys in radio groups, Enter to activate and Escape to dismiss safe overlays. Trap focus inside dialogs and return it to the trigger. Provide keyboard alternatives to dragging, labeled media controls, live announcements for important status changes, visible inline errors and a focusable error summary. Target at least 4.5:1 text contrast and 3:1 for large text and essential control edges.
- Only use fictional projects and synthetic content. Never show secrets, personal file paths, private transcripts, raw logs or credentials.

## Continuous sample project

Carry **How does the internet work?** through every step. Audience is beginners aged 12+. Objective is to explain how a request travels from a phone through a router to a server and returns. Use eight scenes with an estimated total of 72 s. Show a 3.5 s scene 03 called **The router forwards the request**. Draw the router on the left, server on the right and a small copper packet on a labeled connecting line. Reveal the objects with the spoken phrases. Use a clear schematic on the storyboard and a matching illustrated video frame in Preview. Keep the interface separate from the video. Show **v02 approved** and **v03 in progress** together, then v03 ready for review, then v03 approved. Use **01:12** and **14.8 MB** on its completed export.

## D01 · Library

1. **First visit.** Show “Your videos”, a restrained line illustration of three storyboard frames, one sentence about the workflow, Create video and Try “How does the internet work?”. A creation action goes directly to Idea.
2. **Populated library.** Show filters All, Drafts, Generating, Ready and Needs attention. Use a responsive project grid with a portrait thumbnail or schematic placeholder, title, last updated time and readable status. Include the internet example, The water cycle, RAM vs storage and Bicycle brakes. Distinguish “Ready for review” from “Approved · Download available”. A working card can still offer Download approved v02.
3. **Actions and exceptions.** Show open, inline rename, download an approved file and delete. Include loading, empty filter with Clear filter, unavailable library with Retry, and a delete dialog naming the project. Explain pending work will stop and project files will be removed while downloaded copies remain. Cancel returns focus. Confirm shows deletion progress and then removes the card.

## D02 · Idea, assistance and offline creation

1. **New project.** Headline “What would you like to explain?” Include an AI-assisted or manual mode choice, topic/context with a 2,000-character counter, optional audience and expandable reference notes with a 20,000-character counter. Use the D03 language and narrator controls inline. Show a live 9:16 sample alongside the form. Include blank, over-limit and valid examples. Keep text when validation fails.
2. **Brainstorm.** A secondary “Help me choose a topic” opens a panel. For “I teach beginner astronomy”, offer three to five suggestions with title, angle and takeaway. Include “Why the Moon changes shape”, “What makes an eclipse?” and “Why do stars twinkle?”. Allow conversational refinement. Use this idea fills the same form and preserves language. For “science”, ask one narrowing question. Flag contradictory or outdated notes and ask for sources when necessary. Do not fabricate citations.
3. **Remote request disclosure.** Before any first Gemini action, including a voice sample, identify the selected content that will leave the device. Explain that free-tier data may be used to improve Google products. Offer Continue with Gemini, Continue manually and Cancel. Never show a key field.
4. **Planning.** Create storyboard opens a real stage label with cancellation and a path back to the library. On success go to Storyboard. On invalid output, refusal, quota or network failure preserve the draft and show a specific recovery action. Keep only one operation active.
5. **Manual path.** Start manually accepts a title and language, skips all online calls and opens a blank storyboard with Add first scene. Explain “Write your script, import a recording for each scene and set caption timing here.” Keep this available with no API key. AI-written scripts may also use recorded narration.

## D03 · Language and narration variants inside Idea and editing

Ask **Which language should your video use?** before narrator selection. Use three equal, accessible radio tiles, each with a short audience hint. First visit has no selection. Later projects visibly remember the last confirmed choice. Source notes, browser language and voice never override it. This changes the video, while interface labels stay in English.

| Selection | Live caption sample |
| --- | --- |
| English · Indian English | Your router sends the request to a server. |
| Hindi (हिन्दी) · Devanagari | राउटर आपका अनुरोध सर्वर तक भेजता है। |
| Hinglish · Roman, initially selected within Hinglish | Router aapki request server tak bhejta hai. |
| Hinglish · Mixed | Router आपकी request server तक भेजता है। |

Only Hinglish reveals the **Caption script** control with Roman and Mixed (Devanagari + English). Update the sample immediately. Show caption-only review when switching script after generation. Keep audio and phrase times intact. Disable storyboard creation until the language and other required inputs are valid.

Filter narrator choices by language. Show tested male and female options where available with sample play/stop, selected state, pace and style. Use the same sentence for comparisons. Show loading, cached playback, unavailable voice and “No tested voice is available. Import a recording for each scene.” Keep Use my recording selectable. In manual mode hide remote preview actions. A voice-only change after generation explains that audio and timing will regenerate while words remain unchanged. Never silently substitute a voice. Send language changes after writing to D06.

## D04 · Storyboard, scene detail and timing

1. **Story review.** Show editable title, audience, learning objective, “8 scenes · Estimated 01:12”, unresolved warnings and an expandable full narration read-through. Use a numbered scene rail with thumbnails and duration. Show the selected card expanded, the next card peeking below and a sticky 9:16 schematic. Each card contains purpose, estimated duration, template, narration, visual plan, motion description and caption phrases. Include add, duplicate, move up/down, reorder by drag and remove with undo. Show a separate empty manual state. Never create a separate script approval screen.
2. **Visual editing.** For scene 03 show the actual router diagram with selectable objects, editable labels, size, supported positions, connectors, reveal and packet motion. Provide a template picker for Hook, Labeled diagram, Process flow and Takeaway. Add a searchable local asset drawer for icons, SVG illustrations, geometry and arrows with thumbnails and compatible slots. Show unavailable illustration → propose labeled shape → review replacement. Flag missing endpoints, broken phrase anchors and labels that overflow. Avoid arbitrary image generation.
3. **Script and caption editing.** Show separate original narration, pronunciation and displayed caption fields. Demonstrate “SQL” spoken as “sequel” while displaying SQL. Show a phrase linked to a motion event, highlight its matching object on focus and let the creator reassign the phrase. Flag meaning-changing caption edits with Update narration or Revert. Preserve unrelated display corrections.
4. **Recorded speech.** Offer per-scene WAV or MP3 drop zone and Browse files. Show file validation, waveform, play, seek, volume, measured duration, Replace and Remove. Label Recorded or Synthesized. Show specific errors for missing, corrupt, empty, truncated or overly long clips and request reimport when needed.
5. **Timing editor.** Present clean narration waveform, playhead, phrase rows, current caption preview and animation markers. Allow Tap start, Tap end, keyboard marking and numeric start/end values in milliseconds. Illustrate p1 at 100–1500 ms and p2 at 1500–3400 ms. Start the packet at p2. Pair uncertain words with Review timing. Show manual entry if alignment fails. Highlight overlaps, missing times, broken links and a third caption line. Jump directly to the issue. Never invent timing from transliteration length.
6. **Approval.** Use Approve & generate video. Explain exactly which story version will be frozen. Pending saves, unconfirmed changes and invalid required fields block the action. AI timing can follow approval. For manual workflows allow creator-entered timing before rendering. Make clear that edits during a job create a later draft.

## D05 · Generation and recovery within Preview

Show these as states of step 3, never as an extra step. Keep the project header and Download approved v02 visible.

- **Running.** Use a vertical stage list with Preparing scenes, Creating narration, Timing visuals and captions, Rendering video and Checking output. Show completed checks, one current stage, upcoming stages and measured counts such as “3 of 8 scenes rendered”. Avoid invented percentages or ETAs. Show “You can close this tab. Keep this computer awake.” Include Return to library, Edit a new draft and Cancel generation. Reopening reconnects to the existing job.
- **Cancel.** Explain that a started provider request may finish but its result will not replace the approved file. Offer Keep generating and Cancel generation. Show cancelled state and retained draft.
- **Interrupted.** Show worker recovery from the last verified stage and scene reuse. Repeated clicks or refresh return to the same job. A stale result never replaces the current one.
- **Provider blocked.** Distinguish a short rate limit with verified wait time, exhausted daily quota with manual retry, policy rejection with edit guidance, and unavailable voice with Choose another voice or Import recording. Keep completed scenes. Offer Continue manually. No upsell.
- **Timing review.** Use “Your video is 4 seconds over the 90-second limit.” Show actual duration and affected scenes. Explain only small silent-gap or end-hold adjustments may be automatic, at most 250 ms per gap or hold and 2 s total. Offer Edit narration or Replace recording. Require approval for new wording. Include a too-short variation. Never cut speech or automatically stretch it.
- **Other failures.** Include low disk with required and free space, missing assets, unreadable recording, failed validation and interrupted save. Each state names the failed step, preserved work and next action. Offer Retry only where safe. Failed output is unavailable for export.

## D06 · Preview, revisions, language changes and history

1. **Validated preview.** Show a prominent upright 9:16 player sized to fit the viewport, captions on, timestamp, scrubber with eight scene markers, play/pause, seek, volume, mute, full screen and scene jump list. Include “v03 · Ready for review”, measured time, timing adjustments and Approve for export. A low-resolution draft is conspicuously labeled with approval unavailable until full resolution is checked.
2. **Video composition.** Warm paper, high-contrast flat vectors, restrained labels and timed motion. Keep important objects in the upper visual zone, clear of the right edge and bottom overlays. On a 1080 × 1920 example, start with x 90–900 and y 160–1280 for diagrams and y 1330–1610 for captions. Keep captions within two lines. Preview safe-area guides in the editor only. Show the same frame in desktop and phone layouts.
3. **Conversational changes.** Show a panel titled “Revise” with scope Entire video or Scene 03, request field, recent changes and Send. Show “Make the router label larger” with before/after schematics, changed fields and “Narration and timing will stay the same.” Offer Keep changes, Discard and Restore previous. Ask one focused question if ambiguous. Reject stale proposals with Compare latest version. A visual or spelling change goes to a new preview. Spoken or structural changes return to Storyboard for approval. Show every revised preview awaiting final approval.
4. **Change language.** Show current and target language, affected narration, labels, captions and recordings. Confirm “Create a translated draft? Your original video and recordings will stay available.” Offer Cancel and Create translated draft. Support manual translation offline. Mark recordings needing replacement, confirm the narrator and return to Storyboard before creating speech. Changing only Hinglish script goes to display review.
5. **History.** List version number, parent, language, time, change summary, review state and separate approved export badge. Show View, Compare, Restore as new draft and Download approved version where appropriate. Make a failed v03 and approved v02 visible together. Restoring keeps history intact.
6. **Conflicting saves.** Show two tabs editing the same draft. Compare local text with latest saved text, preserving both. Offer Keep local copy and Reload saved version with confirmation. Block approvals while unresolved. Show local-only edits waiting to reconnect and recovery after refresh.

## D07 · Export

Show the exact approved full-resolution video, “Approved v03”, file name **how-the-internet-works-v03.mp4**, 01:12, 1080 × 1920, 30 fps, H.264 + AAC, captions included and 14.8 MB. Primary action Download MP4. Secondary Back to edit creates a new draft without changing approved bytes. Link to Library and version history. Repeated downloads reuse the reviewed file. Include checking file, download started, unavailable or altered master and older approved download states. If damaged, block download and offer Restore backup or Rebuild and review. End here. No social posting or additional rendering after approval.

## D08 · Local setup, storage and diagnostics

Provide a utility panel from Library, separate from the four steps. Emphasize manual local use. Show the selected media folder by friendly name, Change folder, local service availability, rendering tools, fonts, optional alignment and AI feature availability. Use Ready, Optional, Needs setup and Retry check with repair guidance. No secret entry, secret display or mandatory setup wizard.

Show disk capacity and usage by project, protected originals, pinned versions, approved files and reclaimable cache. Before Clear cache show recoverable bytes and what remains. Include low-space recovery returning to the blocked job. Show Create local backup, verification, Restore as new project, damaged-backup error and success with Open restored project. Preserve the current project. Provide minimal local diagnostics with stage, revision, elapsed time, reuse count, error category and safe recovery action. Exclude raw prompts, customer data, paths and secrets.

## D09 · Separate V1 extension only

Create matching variants of Storyboard and Preview. Keep these features absent from MVP navigation.

- Add Comparison, Timeline, Chart and Step sequence to the template picker. Show side-by-side differences, meaningful chronological order, a sourced chart and staged instructions. Use illustrative sample values 10, 20, 30 with an explicit “Illustrative data” label. Show missing source and incorrect-value review. Differentiate series with patterns, direct labels and ink, wine and copper.
- Effects default off. Show an opt-in during planning and editable suggestions linked to a scene, phrase or event. Design a searchable local effects library with audition, source, usage rights and WAV/MP3 import. Include a subtle packet-arrival click.
- Design a two-track mixer with clean narration and sound effects. Provide individual gain, mute, solo, trim, move, offset, fades, replace, delete, automatic reduction under speech, peak warning and whole-video playback. Include a keyboard-editable cue sheet on narrow screens.
- Show missing clip → Replace or Omit explicitly, moved phrase → Review anchor, overlapping effects → lower gain, and long tail → fade at boundary. Muting effects changes the mix only. Keep the narration, caption timing, frame sequence and duration unchanged.

## Component sheet and prototype paths

Create a reusable component sheet with role-based color tokens, typography samples in both scripts, spacing, icon styles, buttons, links, radio tiles, segmented controls, dropdowns, tabs, text areas and counters, tooltip, checkbox, switches, sliders, stepper, project cards, menus, scene rows, object picker, caption editor, waveform, time fields, player, comparison view, badges, inline alerts, progress list, skeletons, empty states, toast, modal, drawer and bottom sheet. For interactive controls show applicable default, hover, focus, pressed, selected, disabled, busy, error and completed states. Include accessible names for icon buttons.

Connect these seven prototype paths and include back, dismissal, retry and cancel destinations.

| Flow | Walkthrough |
| --- | --- |
| A · First video | Library → Idea → choose language and voice → disclosure → storyboard → approve → generation → validated preview → approve → download |
| B · Brainstorm | Broad interest → suggestions → refine → select → retain language → return to Idea |
| C · Edit story | Select scene → request change → compare → discard or keep → restore → approve |
| D · Edit video | Preview → visual change → new preview → spoken change → storyboard review → regenerate → approve |
| E · Resume | Leave during generation → library → reopen job → recover quota or interrupted stage → review while old export remains available |
| F · Narrator | Compare voice samples → change voice → confirm new timing → review or replace with recording |
| G · Offline | Start manually → choose Hindi → build scenes → import recordings → mark phrases → approve → render locally → preview → download |

## Final review

Return a screen index keyed to D01–D09 with clear frame names such as “D04 · Scene 03 · Timing overlap · Narrow”. Include the design system, desktop and narrow frames, tablet adaptations, prototype connections and a short list of any unresolved decisions. Show the happy path first and exception states beside their parent screen. Verify all seven paths, both approval points, all three languages, both Hinglish scripts, offline creation and previous-version recovery. Inspect every status, illustration and native control for green. Keep the result ready for creator review before implementation.
