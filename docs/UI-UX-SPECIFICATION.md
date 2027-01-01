# Narratoon AI · Workspace and interaction design

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

[Open the interactive prototype](UI-PROTOTYPE.html) in a browser. Choose Hinglish, switch Roman to Mixed, then follow the router scene through approval. Use Library to see the sample project. This offline design demo uses a fixed diagram and sample captions. Edits last only in memory. Voice selection, translation, rendering and approval are simulated. Media upload, playback, persistence and download belong to the implementation.

## Layout and visual language

Use the creator-approved [Stitch handoff](../design/README.md) for visual implementation. The earlier demo documents navigation only. Its colors are retired. Exclude green from the new interface, including success states. The creator approved Oxblood & Vellum with D00.01 and D01 on 2027-01-01. Pair every status with text and an icon. Proposed type defaults for review are locally bundled Latin and Devanagari fonts, 16 px body, 20 px section titles and 28–40 px screen titles. Allow at least 1.5 line height for mixed script.

For D01 use a 1200 px maximum width, four desktop columns, two tablet and 390 px columns, and one column below 380 px. For the later editor screens, on desktop center the working area at 1,100 px. Place the step indicator above the heading. Use a wide editing column and a narrow 9:16 preview with a 22 px gap. Keep the primary action aligned right and visible while reviewing long scenes. Below 760 px stack controls, preview and actions. Preserve all controls at 320 px, allow options to wrap, and avoid covering fields with the keyboard. Test the caption sample on the real rendered frame separately.

## Screen contracts

| Surface | Content and actions | Exit rule |
| --- | --- | --- |
| Library | Create video, filters All / Drafts / Generating / Ready / Needs attention, thumbnail, title, updated time, state. Open, rename, download approved version, confirm delete. | Empty state offers “How does the internet work?” and Create video |
| 1 · Idea | Topic or manual title, optional audience and notes with counters, language, caption example, narrator, optional brainstorming | Choose language and valid input. Create storyboard or Start manually |
| 2 · Storyboard | Scene cards, purpose, schematic, duration, inline narration, captions, phrase anchors, recording and timing tools. Show total estimate and unresolved items. | Flush saves, resolve errors, then Approve & generate video |
| 3 · Preview | Stage status followed by full-size master player, actual duration, revision, captions, timing changes and revision panel | Approve for export only after full validation. Disable approval on a draft proxy |
| 4 · Export | Identical reviewed file, revision, size, duration, dimensions and filename | Download MP4 or Back to edit. Repeated downloads reuse the same bytes |

Keep the current project, language, save status and version history accessible throughout. Show a separate “Download approved v02” while v03 runs. A validated preview can be Ready for review before a download exists. Filter Needs attention for blocked jobs or unsaved conflicts. Never imply a newer draft was approved.

## Language and voice

Ask **Which language should your video use?** before narrator selection. Use a labeled radio group. First use has no selection. Later projects visibly preselect the last confirmed choice. Never change it when notes are pasted. Keep interface labels unchanged.

| Choice | Caption sample | Guidance |
| --- | --- | --- |
| English | Your router sends the request to a server. | Explain in English |
| Hindi (हिन्दी) | राउटर आपका अनुरोध सर्वर तक भेजता है। | Speak Hindi with Devanagari captions |
| Hinglish · Roman | Router aapki request server tak bhejta hai. | Mix Hindi and English, using Latin letters |
| Hinglish · Mixed | Router आपकी request server तक भेजता है। | Keep English terms in Latin script |

Only Hinglish reveals **Caption script** with Roman selected initially and Mixed (Devanagari + English) available. Update the live sample immediately. Display-only conversions require caption review and keep spoken content, audio and phrase timing intact.

Offer tested voice presets with the same sample sentence and a persistent **Use my recording** option. Choosing recorded narration can accompany an AI-written script. **Start manually** is a separate offline path that disables every provider call. If no preset works show “No tested voice is available. Import a recording for each scene.” Keep all languages selectable.

After text exists, **Change language** opens a dialog naming the target, affected labels and need for new narration. **Cancel** changes nothing. **Create translated draft** preserves the source, supports manual translation and returns to Storyboard. Mark clips awaiting replacement. Require approval before new speech. Switching voice alone retains the words and explains retiming.

## Editing and recovery

- Brainstorming returns three to five suggestions. Selecting one fills the topic. Before the first remote call show the content disclosure and a manual alternative.
- Each scene supports add, duplicate, move up/down and remove. Choose template and assets from the local registry. Label static images “Schematic”. Expand the revision panel with a visible scope such as “Scene 3”. Show changed fields, Keep changes, Discard and Restore previous.
- The timing editor plays clean speech. Tab through phrase rows, mark start/end during playback or enter milliseconds. Highlight overlaps and missing anchors with links to rows. Provide play/pause, seek, mute and volume. In the extension add separate SFX gain, audition, trim, fades and missing clip recovery.
- After one second idle save the draft. Announce Saving, Saved or Save failed. Preserve local text on disconnect. On conflict offer Compare, Keep local copy or Reload saved version. Block approval until reconciled.
- During generation display actual stage and measured counts only. Offer Cancel and Return to library. When quota runs out offer Retry when available or Continue manually. Low disk shows required space, available space and cleanup. A missing master offers Restore backup or Rebuild and review.
- Storage settings show project size, protected files and reclaimable cache. Preview deletion impact, confirm project name, and explain downloaded copies are safe. Restore backups into a new project.

## Accessibility acceptance

Use native controls, ordered headings, visible selected states, 44 px targets, keyboard alternatives to dragging, live status text and a focusable error summary. Focus the new heading on navigation and return focus to the triggering control after dialogs. Respect reduced motion in the editor. Check contrast, 200% zoom, screen reader labels and conjunct shaping. Match each gate to the [API](API-SPECIFICATION.md) and [test cases](TESTING-PLAN.md).
