import { z } from 'zod';
import { id, parse, type FieldError, type Result, type Scene } from './scene.js';

const ms = z.int().nonnegative();
const interval = z.strictObject({ id, startMs: ms, endMs: ms, startFrame: ms, endFrame: ms });
const manifest = z.strictObject({
  sceneId: id,
  durationMs: z.int().positive(),
  frameCount: z.int().positive(),
  phrases: z.array(interval).min(1),
  clipChecksum: z.string().regex(/^[a-f0-9]{64}$/),
  alignment: z.discriminatedUnion('method', [
    z.strictObject({ method: z.literal('manual'), confirmed: z.literal(true) }),
    z.strictObject({ method: z.literal('local'), confidence: z.number().min(0).max(1) }),
  ]),
  dependencyVersions: z.record(id, id).refine((v) => Object.keys(v).length > 0, 'MISSING_VERSION'),
  globalStartFrame: ms,
  reviewedPhraseFallbacks: z.array(z.int().nonnegative()).optional(),
});
type Manifest = z.infer<typeof manifest>;
const roundFrame = (value: number) => Math.floor((value * 30 + 500) / 1000);

// This phase accepts phrase-level measurements. Word-level timing comes later.
export function validateTiming(
  scene: Scene,
  input: unknown,
): Result<{ manifest: Manifest; eventFrames: number[] }> {
  const parsed = parse(manifest, input);
  if (!parsed.ok) return parsed;
  const m = parsed.value;
  const errors: FieldError[] = [];
  const fail = (field: string, code = 'INVALID_TIMING') => errors.push({ field, code });
  if (m.sceneId !== scene.id) fail('sceneId', 'BROKEN_ANCHOR');
  if (m.phrases.length !== scene.phrases.length) fail('phrases', 'PHRASE_COVERAGE');
  if (m.frameCount !== Math.ceil((m.durationMs * 30) / 1000)) fail('frameCount');
  const starts = new Map<string, number>();
  m.phrases.forEach((p, i) => {
    const path = 'phrases[' + i + '].';
    if (p.id !== scene.phrases[i]?.id) fail(path + 'id', 'BROKEN_ANCHOR');
    const prev = m.phrases[i - 1];
    if (prev && p.startMs < prev.endMs) fail(path + 'startMs');
    if (p.endMs <= p.startMs || p.endMs > m.durationMs) fail(path + 'endMs');
    if (p.startFrame !== roundFrame(p.startMs) || (prev && p.startFrame < prev.endFrame))
      fail(path + 'startFrame');
    if (p.endFrame !== roundFrame(p.endMs) || p.endFrame <= p.startFrame || p.endFrame > m.frameCount)
      fail(path + 'endFrame');
    starts.set(p.id, p.startMs);
  });
  const reviewed = new Set(m.reviewedPhraseFallbacks);
  for (const i of reviewed) if (!scene.animations[i]?.wordSpan) fail('reviewedPhraseFallbacks');
  const reveals = new Map<string, number>();
  const eventFrames = scene.animations.map((a, i) => {
    const path = 'animations[' + i + '].';
    if (a.wordSpan && !reviewed.has(i)) fail(path + 'wordSpan', 'REVIEW_REQUIRED');
    const anchor = starts.get(a.anchorPhraseId);
    if (anchor === undefined) fail(path + 'anchorPhraseId', 'BROKEN_ANCHOR');
    const time = (anchor ?? 0) + (a.offsetMs ?? 0);
    const frame = roundFrame(time);
    if (time < 0 || time >= m.durationMs || frame >= m.frameCount) fail(path + 'offsetMs');
    if (a.type === 'reveal') reveals.set(a.objectId, Math.min(frame, reveals.get(a.objectId) ?? Infinity));
    return frame;
  });
  // Simultaneous reveals are visible regardless of the input array order.
  scene.animations.forEach((a, i) => {
    for (const key of ['from', 'to'] as const) {
      const endpoint = a[key];
      if (endpoint && (reveals.get(endpoint) ?? Infinity) > eventFrames[i]!)
        fail('animations[' + i + '].' + key, 'HIDDEN_ENDPOINT');
    }
  });
  return errors.length ? { ok: false, errors } : { ok: true, value: { manifest: m, eventFrames } };
}
