# Public repository rules

- Never publish credentials, actual environment files, private user content or sensitive test inputs or outputs. This includes Git history, commit messages, pull requests, issues, CI logs, attachments and design exports. Keep private evidence local. Do not send it to external scanning services.
- Only the root `.env.example` may be tracked as an environment template. Use blank secrets and public local defaults. Never print environment values or include them in screenshots, errors, fixtures or diagnostics.
- Use synthetic fixtures, mock provider responses and disposable test data. Keep real recordings, captured requests, signed links, browser session state, database dumps, traces and unredacted QA evidence out of Git and uploads. Report only sanitized findings.
- Before each commit, stage explicit paths, check tracked and staged files for sensitive names and content, and review the intended diff without exposing values. Before pushing, check every outgoing commit, including deleted files and commit messages. Stop on a possible leak or incomplete check. Never bypass safeguards or force-add private files.
- Follow [the phase review plan](docs/IMPLEMENTATION-PLAN.md). Update the plan with each implementation, fix and requested verification. Pause for creator review after each delivery.
