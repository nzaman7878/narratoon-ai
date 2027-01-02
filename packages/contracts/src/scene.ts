import { z } from 'zod';

export type FieldError = { code: string; field: string };
export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };
export function parse<T>(schema: z.ZodType<T>, input: unknown): Result<T> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  // Unknown key names and invalid values are untrusted. Only report known paths.
  return {
    ok: false,
    errors: result.error.issues.map((issue) => ({
      field:
        issue.path
          .slice(0, issue.path[0] === 'dependencyVersions' ? 1 : undefined)
          .reduce<string>(
            (path, k) =>
              typeof k === 'number' ? path + '[' + k + ']' : (path ? path + '.' : '') + String(k),
            '',
          ) || '$',
      code:
        issue.code === 'unrecognized_keys'
          ? 'UNKNOWN_FIELD'
          : issue.path.at(-1) === 'schemaVersion'
            ? 'UNSUPPORTED_VERSION'
            : issue.code === 'custom'
              ? issue.message
              : 'INVALID_FIELD',
    })),
  };
}

export const id = z.string().regex(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/);
const languages = z.enum(['english', 'hindi', 'hinglish']);
const scripts = z.enum(['latin', 'devanagari', 'roman', 'mixed']);
const templates = z.enum(['hook', 'labeled_diagram', 'process_flow', 'takeaway']);
const graphemes = new Intl.Segmenter('und', { granularity: 'grapheme' });
const fits = (text: string, limit: number) => {
  let n = 0;
  for (const _ of graphemes.segment(text)) if (++n > limit) return false;
  return true;
};
// Content fields are plain text. No HTML, styles, scripts or remote resources.
const markup =
  /<[!?/]?[a-z][^>]*>|(?:https?|file|ftp):\/\/|javascript\s*:|data:[\w.+-]+\/|url\s*\(|@import\b/i;
const executable =
  /=>|\b(?:eval|alert|fetch|function)\s*\(|\bon\w+\s*=|[{}]|(?:^|;)\s*(?:color|background|font-size|position|display|width|height)\s*:/i;
const plain = z
  .string()
  .trim()
  .refine((s) => !markup.test(s) && !executable.test(s), 'UNSAFE_CONTENT');
const required = plain.refine((s) => s.length > 0, 'REQUIRED');
const phrase = z.strictObject({
  id,
  spokenText: required,
  displayText: required.refine(
    (s) => fits(s, 240) && s.split(/\r\n?|[\n\u2028\u2029]/).length <= 2,
    'CAPTION_LIMIT',
  ),
});
const pronunciation = z.strictObject({ phraseId: id, written: required, spoken: required });
const narration = z.strictObject({ text: required, pronunciations: z.array(pronunciation) });
const object = z.strictObject({
  id,
  asset: id,
  slot: id,
  sizePreset: id.optional(),
  labelSize: z.enum(['small','regular','large']).optional(),
  label: plain.refine((s) => fits(s, 48), 'LABEL_LIMIT'),
});
const span = z.strictObject({ start: z.int().nonnegative(), end: z.int().positive() });
const event = z.strictObject({
  type: z.enum(['reveal', 'emphasis', 'connect', 'move_along_path']),
  objectId: id,
  anchorPhraseId: id,
  offsetMs: z.int().optional(),
  wordSpan: span.optional(),
  from: id.optional(),
  to: id.optional(),
});
const scene = z.strictObject({
  schemaVersion: z.literal(1),
  id,
  order: z.int().positive(),
  purpose: required,
  template: templates,
  language: languages,
  captionScript: scripts,
  narration,
  estimatedDurationMs: z.int().positive(),
  phrases: z.array(phrase).min(1),
  objects: z.array(object).min(1),
  animations: z.array(event).min(1),
  sourceRefs: z.array(id).optional(),
  illustrative: z.boolean().optional(),
});
const plan = z.strictObject({
  schemaVersion: z.literal(1),
  title: required,
  audience: required.default('General audience'),
  objective: required,
  language: languages,
  captionScript: scripts,
  scenes: z.array(scene).min(1),
});
export type Plan = z.infer<typeof plan>;
export type Scene = Plan['scenes'][number];

// A draft may have incomplete text, empty collections and dangling references.
const draftScene = scene.partial().extend({
  purpose: plain.optional(),
  narration: narration
    .partial()
    .extend({
      text: plain.optional(),
      pronunciations: z
        .array(pronunciation.partial().extend({ written: plain.optional(), spoken: plain.optional() }))
        .optional(),
    })
    .optional(),
  phrases: z
    .array(phrase.partial().extend({ spokenText: plain.optional(), displayText: plain.optional() }))
    .optional(),
  objects: z.array(object.partial().extend({ label: plain.optional() })).optional(),
  animations: z.array(event.partial().extend({ wordSpan: span.partial().optional() })).optional(),
});
const draft = plan.partial().extend({
  schemaVersion: z.literal(1),
  title: plain.optional(),
  objective: plain.optional(),
  audience: plain.optional(),
  scenes: z.array(draftScene).optional(),
});
export const readDraft = (input: unknown) => parse(draft, input);

// The only supported legacy format is the explicit synthetic v0 fixture.
// Do not infer versions or silently discard unrecognized fields.
const legacy = plan.extend({
  schemaVersion: z.literal(0),
  scenes: z.array(
    scene.omit({ schemaVersion: true }).extend({
      phrases: z.array(phrase.omit({ displayText: true }).extend({ caption: required })),
    }),
  ),
});
export function readPlan(input: unknown): Result<Plan> {
  if (typeof input !== 'object' || !input || !('schemaVersion' in input) || input.schemaVersion !== 0)
    return parse(plan, input);
  const old = parse(legacy, input);
  if (!old.ok) return old;
  return parse(plan, {
    ...old.value,
    schemaVersion: 1,
    scenes: old.value.scenes.map((s) => ({
      ...s,
      schemaVersion: 1,
      phrases: s.phrases.map(({ caption, ...p }) => ({ ...p, displayText: caption })),
    })),
  });
}
