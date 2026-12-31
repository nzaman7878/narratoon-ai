# Narratoon · Screen-by-screen Stitch prompts

[Open the offline prompt picker](picker.html) in a browser for **Copy prompt**, or open a Markdown file below and copy its entire contents. [Original design brief](../STITCH-PROMPT.md) · [Design handoff](../README.md)

1. Start with **D00.01** to establish the component sheet. Keep it as the reference for all later work in the same Stitch project.
2. Paste one prompt at a time. Each includes the same design system. For dialogs and alternate states, use the existing parent screen as a visual reference. Keep the shell fixed and change only the requested state.
3. For a quick first pass through the main workflow use D01.02 → D02.01 → D03.01 → D03.03 → D02.03 → D02.04 → D04.02 → D04.08 → D05.01 → D06.01 → D07.01. Then work through the remaining states. Keep D09 separate from the MVP.
4. Check that type sizes, header, action positions, buttons, icons and status colors match at both widths. Review the seven paths in the original brief, including offline creation. Record accepted frames in the handoff. No palette or design is approved by generating it.

If a screen drifts, ask Stitch to “Keep this screen’s content and behavior. Match the Narratoon Studio 01 component sheet exactly, including Oxblood & Vellum colors, type hierarchy, header height, 44 px controls, icons and interaction states. Remove every green tint.”

## D00 · Foundations

- [D00.01 · Design system and component sheet](D00.01-design-system.md)

## D01 · Library

- [D01.01 · Empty library](D01.01-first-visit.md)
- [D01.02 · Project library](D01.02-library.md)
- [D01.03 · Project actions and rename](D01.03-project-menu.md)
- [D01.04 · Delete project confirmation](D01.04-delete.md)
- [D01.05 · Library loading and recovery](D01.05-library-recovery.md)

## D02 · Idea

- [D02.01 · Idea and notes](D02.01-idea.md)
- [D02.02 · Brainstorming drawer](D02.02-brainstorm.md)
- [D02.03 · First remote request disclosure](D02.03-disclosure.md)
- [D02.04 · Storyboard planning](D02.04-planning.md)
- [D02.05 · Offline manual creation](D02.05-manual.md)

## D03 · Language and voice

- [D03.01 · Video language picker](D03.01-language.md)
- [D03.02 · Hinglish caption script](D03.02-hinglish.md)
- [D03.03 · Narrator selection and audition](D03.03-narrator.md)
- [D03.04 · Unavailable voice and fallback](D03.04-voice-unavailable.md)
- [D03.05 · Change narrator confirmation](D03.05-change-voice.md)

## D04 · Storyboard

- [D04.01 · First manual scene](D04.01-empty-board.md)
- [D04.02 · Storyboard overview](D04.02-storyboard.md)
- [D04.03 · Scene visual editor](D04.03-visual-editor.md)
- [D04.04 · Local asset picker](D04.04-assets.md)
- [D04.05 · Narration, pronunciation and caption text](D04.05-narration.md)
- [D04.06 · Import scene narration](D04.06-imports.md)
- [D04.07 · Caption and animation timing](D04.07-timing.md)
- [D04.08 · Storyboard approval](D04.08-approval.md)

## D05 · Generation

- [D05.01 · Generation progress](D05.01-rendering.md)
- [D05.02 · Cancel generation](D05.02-cancel.md)
- [D05.03 · Resume interrupted generation](D05.03-resume.md)
- [D05.04 · Daily quota reached](D05.04-quota.md)
- [D05.05 · Provider rejection](D05.05-rejection.md)
- [D05.06 · Duration outside range](D05.06-duration.md)
- [D05.07 · Validation and media failure](D05.07-failed.md)

## D06 · Preview and revisions

- [D06.01 · Full video review](D06.01-preview.md)
- [D06.02 · Draft preview](D06.02-draft.md)
- [D06.03 · Conversational revision](D06.03-revise.md)
- [D06.04 · Review proposed changes](D06.04-compare.md)
- [D06.05 · Change language and translate](D06.05-translation.md)
- [D06.06 · Version history](D06.06-history.md)
- [D06.07 · Save conflict and recovery](D06.07-conflicts.md)

## D07 · Export

- [D07.01 · Approved MP4](D07.01-download.md)
- [D07.02 · Missing or damaged export](D07.02-missing.md)

## D08 · Local tools

- [D08.01 · Local setup and service status](D08.01-setup.md)
- [D08.02 · Storage and cache cleanup](D08.02-storage.md)
- [D08.03 · Low disk space](D08.03-low-space.md)
- [D08.04 · Create a backup](D08.04-backup.md)
- [D08.05 · Restore a backup](D08.05-restore.md)
- [D08.06 · Local diagnostics](D08.06-diagnostics.md)

## D09 · V1 extension

- [D09.01 · Additional scene templates](D09.01-templates.md)
- [D09.02 · Chart data review](D09.02-chart.md)
- [D09.03 · Effects catalog and cues](D09.03-effects.md)
- [D09.04 · Audio mixer](D09.04-mixer.md)
- [D09.05 · Repair effect timing](D09.05-cue-repair.md)
