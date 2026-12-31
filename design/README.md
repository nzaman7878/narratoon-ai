# Narratoon · Stitch design handoff

[Implementation plan](../docs/IMPLEMENTATION-PLAN.md) · [Interaction requirements](../docs/UI-UX-SPECIFICATION.md) · [Compare palette suggestions](palettes.html)

[Open the screen-by-screen prompts](stitch-prompts/README.md) or [use the offline copy tool](stitch-prompts/picker.html). Start with D00.01, then design one screen at a time. The [complete Stitch prompt](STITCH-PROMPT.md) remains the reference for the full workflow.

**Awaiting creator design and approval.** The creator chooses the visual direction in Stitch. No palette or screen has been selected. The color sheet is for comparison only. Exclude green from buttons, selection, focus, charts and status indicators in the app.

## How to hand off the design

Use the connected Stitch MCP project or dated exports supplied by the creator. Record a stable version for each review. Store approved shareable exports under `design/stitch/<version>/`, using screen IDs below as filename prefixes. Keep private drafts in ignored `design/private/`. Never add tokens, signed URLs or real project content. Include screenshots, component states and layout notes. Treat generated code as a design reference.

| ID | Screens and states to review together | Status |
| --- | --- | --- |
| D01 | Library, empty state, filters, project menu and deletion confirmation | Pending |
| D02 | Idea, notes, brainstorming, manual path, provider disclosure | Pending |
| D03 | English, Hindi, Hinglish, Roman and mixed captions, voice previews and recording fallback | Pending |
| D04 | Storyboard, scene editing, assets, pronunciation, timing and recording import | Pending |
| D05 | Progress, cancel, quota, retry, unavailable media and recovery | Pending |
| D06 | Preview, revision panel, translation confirmation, version history and conflicting saves | Pending |
| D07 | Export, previous approved download, missing or damaged master | Pending |
| D08 | Storage, backup, restore, offline and low disk space | Pending |
| D09 | Extension templates and SFX mixer, reserved for Phase 6 | Pending |

## Approval checklist

- [ ] Link each screen to a reviewed desktop and narrow layout. Include intermediate sizing rules and a 320 px check.
- [ ] Define typography, spacing, surfaces, icons, focus, disabled, error and success treatments. Include keyboard navigation, reduced motion and mixed-script samples.
- [ ] Check text contrast and control boundaries for the selected palette. Distinguish statuses with words and symbols.
- [ ] Walk through PRD flows A–G, confirm the two approval points and resolve omissions.
- [ ] Record the creator’s explicit approval below before implementing any screen. If the design changes, record the new version and affected IDs before updating code.

| Version or export | Stitch references | Selected colors | Creator decision and date | Affected phases |
| --- | --- | --- | --- | --- |
| Pending | Pending | Unselected | Awaiting review | 0–6 |
