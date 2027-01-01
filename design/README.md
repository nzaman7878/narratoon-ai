# Narratoon · Stitch design handoff

[Implementation plan](../docs/IMPLEMENTATION-PLAN.md) · [Interaction requirements](../docs/UI-UX-SPECIFICATION.md) · [Compare palette suggestions](palettes.html)

[Open the screen-by-screen prompts](stitch-prompts/README.md) or [use the offline copy tool](stitch-prompts/picker.html). Start with D00.01, then design one screen at a time. The [complete Stitch prompt](STITCH-PROMPT.md) remains the reference for the full workflow.

**D00.01 and D01 drafts available.** The creator chooses the visual direction in Stitch. No palette or screen has been selected. The color sheet is for comparison only. Exclude green from buttons, selection, focus, charts and status indicators in the app.

## How to hand off the design

Use the connected Stitch MCP project or dated exports supplied by the creator. Record a stable version for each review. Store approved shareable exports under `design/stitch/<version>/`, using screen IDs below as filename prefixes. Keep private drafts in ignored `design/private/`. Never add tokens, signed URLs or real project content. Include screenshots, component states and layout notes. Treat generated code as a design reference.

| ID | Screens and states to review together | Status |
| --- | --- | --- |
| D00.01 | Shared components and correction sheet | R2 draft |
| D01 | Library, empty state, filters, project menu and deletion confirmation | R2 draft |
| D02 | Idea, notes, brainstorming, manual path, provider disclosure | Pending |
| D03 | English, Hindi, Hinglish, Roman and mixed captions, voice previews and recording fallback | Pending |
| D04 | Storyboard, scene editing, assets, pronunciation, timing and recording import | Pending |
| D05 | Progress, cancel, quota, retry, unavailable media and recovery | Pending |
| D06 | Preview, revision panel, translation confirmation, version history and conflicting saves | Pending |
| D07 | Export, previous approved download, missing or damaged master | Pending |
| D08 | Storage, backup, restore, offline and low disk space | Pending |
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

## Approval checklist

- [ ] Link each screen to a reviewed desktop and narrow layout. Include intermediate sizing rules and a 320 px check.
- [ ] Define typography, spacing, surfaces, icons, focus, disabled, error and success treatments. Include keyboard navigation, reduced motion and mixed-script samples.
- [ ] Check text contrast and control boundaries for the selected palette. Distinguish statuses with words and symbols.
- [ ] Walk through PRD flows A–G, confirm the two approval points and resolve omissions.
- [ ] Record the creator’s explicit approval below before implementing any screen. If the design changes, record the new version and affected IDs before updating code.

| Version or export | Stitch references | Selected colors | Creator decision and date | Affected phases |
| --- | --- | --- | --- | --- |
| 2027-01-01 R2 draft | D00.01-R2 and D01.01-R2 through D01.05-R2 | Unselected | No approval recorded | 2.4 and shared controls |
