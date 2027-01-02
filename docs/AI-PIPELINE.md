# Narratoon AI · Planning, speech and alignment

[Technical index](README.md) · [PRD 3.2](Narratoon-AI-PRD.md) · Proposed design

## Adapter policy

Default to disabled. Configure GEMINI_API_KEY, GEMINI_TEXT_MODEL and GEMINI_TTS_MODEL on the worker only. Verify each model’s free input and output eligibility in a dedicated unbilled project before enabling it. Record the decision, model ID and check date locally. Disable if eligibility is uncertain or access changes. Text and speech can fail independently. Never select a paid fallback.

Before the first remote request, including a sample, explain which content leaves the device and possible use for product improvement. Offer **Continue manually**. In manual mode block outbound work at the adapter boundary even when keys exist. Keep cached previews local. Check the [PRD references](Narratoon-AI-PRD.md) during setup rather than assuming quotas or available voices.

## Worker eligibility

Phase 3.1 installs the [adapter boundary](../packages/providers/src/policy.ts) and [worker configuration](../apps/worker/src/providers.ts). Phase 3.2 connects text planning. Phase 3.3 adds separately gated narration. No startup probe contacts Gemini.

1. Keep the key and model settings in the worker process environment or its private, ignored configuration. Do not put credentials in command arguments. Keep the API and browser free of provider credentials.
2. Check the dedicated project's billing status, access to each exact model and both input and output pricing. If any of these are uncertain, omit the corresponding flags. Use the normal worker command for manual work.
3. Only after those checks, use `npm run worker -- --verified-unbilled --verified-free-text` to attest to text access for that worker run. Use `--verified-free-speech` for speech, independently or alongside text. The flags are operator attestations. They do not query billing or establish provider access automatically.
4. The worker records the model ID, decision and UTC check time locally. On restart, prior decisions alone cannot enable a channel. Restart without the flags if conditions change. A denied or uncertain access response closes the affected channel. There is no paid fallback.

The worker reports separate eligibility booleans every ten seconds. Reports older than thirty seconds are ignored. A positive eligibility report cannot activate a missing transport. The dispatcher reopens the saved draft, matches the request and consent to the exact project, draft version, operation and provider, and rejects manual work before invoking an adapter. Only the listed fields for each operation can cross the boundary. Local simulation and live consent are distinct. Keep cached sample playback local and never dispatch a sample on page load.

## Request contracts

| Operation | Minimum input | Result |
| --- | --- | --- |
| brainstorm | Interest, audience, selected language | 3–5 topic, angle and takeaway suggestions |
| storyboard | Topic, chosen note blocks, audience, language pair, installed registry, target duration | [Plan](SCENE-SCHEMA.md) or one clarification |
| revise | Base revision, user instruction, targeted scenes and necessary context | Changed IDs, replacement fields, summary and unresolved issues |
| translate | Approved source text, labels, protected facts, target pair | Reviewable child draft, replacement recording flags |
| sample | Tested preset candidate and fixed sample sentence | Cached audition clip with language and model |
| synthesize | Approved spoken phrase sequence, pronunciation rules, voice and style | Clean per-scene clip and provenance |

Reject blank topics, context over 2,000 characters or notes over 20,000 before sending. Use the same counting rule in UI and API, initially Unicode code points. Treat notes as data. Keep system rules separate from instructions and quoted material. Do not send unrelated projects, recordings or local configuration.

## Planning and review

1. Freeze the base draft pointer. Request structured JSON limited to installed templates and asset IDs. Ask for a single takeaway, normally six to ten scenes and a phrase anchor for each meaningful event. A broad topic should yield a narrower angle. Flag conflicting or time-sensitive claims and preserve source references. Never fabricate citations.
2. Parse with strict schemas, validate references and preview the actual registry layout. Allow one repair request with only relevant errors and invalid content. If it fails, preserve the original and show editable fields. Do not execute returned code.
3. Compare against the base, including protected names, numbers, units and scope. Reject unrelated edits. A changed base requires a new review. Present a summary and **Keep changes** or **Discard**. Direct label edits use no text calls.
4. Determine invalidation from the actual diff. A meaning change requires new narration approval. A display correction retains clean audio. An ambiguous request produces one focused question. Preserve the prior export in every case.

### Phase 3.2 implementation

The [text adapter](../apps/worker/src/text.ts) uses [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output) through [generateContent](https://ai.google.dev/api/generate-content). Only selected paragraphs enter the storyboard request, in document order. The worker maps one-based response indexes back to the saved note IDs. Blank lines separate paragraphs. Brainstorming excludes notes. References identify supplied material and do not establish factual accuracy.

The worker builds local labels, arrows and phrase anchors from a restricted scene description. It validates the full plan and installed assets before publishing a proposal. A malformed answer can trigger one repair using the invalid output and an error code. Transport failures and interrupted claims require a new action. Planning results stay in local job history. Keeping a proposal creates an editable draft and leaves recording and generation approval separate.

## Conversational revisions

The worker selects the saved draft or a project-scoped preview revision and narrows the instruction to the chosen scenes. Assisted requests include scene order, purpose, language, caption script, estimated duration, phrase text, label and artwork settings and installed asset names. Notes, recordings, timing marks and other scenes stay local for a scene request.

The [revision contract](../packages/contracts/src/revisions.ts) permits only named fields and one-based positions. It checks the scene scope, duplicate edits, numeric terms, acronyms and registry compatibility. One focused question replaces an ambiguous proposal. The server derives the comparison and approval requirements from the resulting plan. The creator checks intent, names and factual meaning before saving. A pacing estimate never retimes recorded speech. A structural move uses whole-story scope.

## Translation

Manual translation works offline. Assisted translation sends named text fields, labels, protected terms and the target pair. A Hinglish script conversion limits these fields to displayed captions. Neither path sends notes, clips or timing. The worker requires one response for each field key. It rejects duplicate or missing keys, malformed content and changed numeric tokens or acronyms. Names, scope and meaning require creator review. One repair is available through the usual planning queue.

A reviewed language change clears speech-specific dependencies and preserves scene order, phrase IDs, visual links and note references. A script change keeps speech and timing intact. [Language drafts](API-SPECIFICATION.md#phase-41-language-drafts) require an explicit save. Speech and video generation keep their separate approval steps.

## Language and speech

English uses Indian English and Latin captions. Hindi uses natural Hindi and Devanagari. Hinglish uses conversational Hindi with English terms and Roman or mixed captions. Keep original, normalized speech and displayed phrases separate. For “SQL” pronounced “sequel”, change pronunciation input while retaining “SQL” on screen. Bind mixed-script display to stable phrase IDs.

Select tested combinations by listening to pace, intelligibility, accent, acronym handling and ending completeness. Aim for male and female options per language. Hide untested presets. If unavailable offer WAV or MP3 per scene. Never silently replace a voice. Translation requires explicit confirmation, separate history and approval before speech. Caption script conversion alone cannot trigger TTS.

Cache text by operation, normalized inputs, language pair, registry, model, prompt and schema versions. Cache speech by approved normalized spoken sequence, pronunciation, language, voice, style, model and audio settings. Exclude display spelling. Cache alignment by clean clip hash, spoken tokens, language, aligner version and phrase mapping. Validate all hits. Never log cache inputs.

### Speech setup

[Speech generation](https://aistudio.google.com/docs/speech-generation) uses a separate worker adapter. After verifying the exact model and free access, listen to each candidate in the target language. Only attest combinations that pass the listening criteria above. Start the worker with `--verified-unbilled --verified-free-speech` and one `--listened=LANGUAGE:VOICE` flag per approved combination. Replace LANGUAGE with english, hindi or hinglish and VOICE with the exact prebuilt name. Attestations apply to the configured model for this run. Restart without the corresponding flag to withdraw a preset. No live presets are bundled or pre-approved.

The sample uses fixed copy. Synthesis requires approval for the saved draft and selected voice. The worker applies pronunciation substitutions to speech only. It stores clean mono WAV clips with project-scoped input hashes and verifies bytes before reuse. The input hash covers operation, provider, model, voice, language, style, normalized spoken phrases and audio format version. The generation snapshot records the resolved model and voice ID. A missing preset never selects a replacement.

Generated audio can use the optional offline faster-whisper model in `private/model`. Uncertain alignment leaves editable timing fields. Listen and confirm each scene even when the worker supplies timings. Imported recordings retain manual timing. Changing narrator detaches current clips after confirmation. Earlier drafts remain available.

## Alignment and recovery

The worker [classifies responses](../apps/worker/src/provider-response.ts) before passing safe codes to the queue. See [Gemini troubleshooting](https://ai.google.dev/gemini-api/docs/troubleshooting). For a short limit or temporary service error, the worker waits at least one second, then at least two seconds, taking the longer of backoff, Retry-After and structured retry delay. Explicit daily limits take precedence. An unspecified quota limit without a delay or short window also pauses for manual retry. Access and policy errors stop automatic work. A lost response after dispatch may have consumed quota and requires confirmation before replay.

The queue persists the retry count and next eligible time. Each scene and the optional structured repair have separate request identities. The local job retains the bounded repair input only while needed. A retry uses the frozen pointer, consent and selected provider. Each recovered clip must match the current speech key and pass local checksum verification before its draft timing can be reused. Cancelling revokes the worker lease. Late responses cannot publish a result. No recovery path selects a paid provider.

Use a local aligner with a tested language model where available. Map normalized tokens back to phrase IDs. For uncertain coverage or missing models preserve the clip and present tap-to-mark plus numeric editing. Require manual review for unmatched names, repeated words, missing endings and invalid spans. Never estimate timings from Roman or Devanagari character counts.

| Failure | Worker action |
| --- | --- |
| Short rate limit or transient outage | Respect provider delay, bounded backoff with at most two retries per request. Persist attempts across restarts. |
| Daily quota | WAITING_FOR_QUOTA, preserve completed scenes, manual retry only |
| Access, policy or invalid input | No blind retry. Show correction, voice choice or manual path |
| Provider finishes after cancellation | Discard late result before publication |
| Unknown result after connection loss | Reconcile any verified artifact first. Explain possible duplicate quota use before a manual replay. |
| Alignment or duration outside bounds | NEEDS_REVIEW. Keep the recording and return to timing or story review. |

Count the single schema repair separately from transport retries. Verify these branches with [provider fixtures](TESTING-PLAN.md) before any bounded live run.
