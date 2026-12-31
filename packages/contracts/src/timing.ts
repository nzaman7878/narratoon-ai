import { z } from 'zod';
import { id, parse, type FieldError, type Result, type Scene } from './scene.js';

const ms = z.int().nonnegative();
export const boundary = z.strictObject({startMs:ms,endMs:ms});
const interval = boundary.extend({
  id, startFrame:ms, endFrame:ms, words:z.array(boundary).min(1).optional(),
});
const manifest = z.strictObject({
  sceneId: id,
  sampleCount: z.int().positive().optional(),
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
export const roundFrame = (value: number) => Math.floor((value * 30 + 500) / 1000);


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
  const samples = m.sampleCount ?? m.durationMs * 48;
  if (m.durationMs !== Math.ceil(samples / 48)) fail('durationMs');
  if (m.frameCount !== Math.ceil(samples / 1600)) fail('frameCount');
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
    if (p.words) {
      const count = scene.phrases[i]?.spokenText.trim().split(/\s+/u).length;
      if (count !== p.words.length) fail(path+'words','WORD_COVERAGE');
      p.words.forEach((word,j) => {
        const previous = p.words![j-1];
        if (word.startMs < (previous?.endMs ?? p.startMs) || word.endMs <= word.startMs ||
            word.endMs > p.endMs) fail(path+'words['+j+']');
      });
    }
    starts.set(p.id, p.startMs);
  });
  const reviewed = new Set(m.reviewedPhraseFallbacks);
  for (const i of reviewed) if (!scene.animations[i]?.wordSpan) fail('reviewedPhraseFallbacks');
  const reveals = new Map<string, number>();
  const eventFrames = scene.animations.map((a, i) => {
    const path = 'animations[' + i + '].';
    let anchor = starts.get(a.anchorPhraseId);
    const phrase = m.phrases.find(p=>p.id===a.anchorPhraseId);
    if (a.wordSpan && !reviewed.has(i)) {
      const {start,end} = a.wordSpan;
      if (!phrase?.words || start >= end || end > phrase.words.length)
        fail(path+'wordSpan','REVIEW_REQUIRED');
      else anchor = phrase.words[start]!.startMs;
    }
    if (anchor === undefined) fail(path + 'anchorPhraseId', 'BROKEN_ANCHOR');
    const time = (anchor ?? 0) + (a.offsetMs ?? 0);
    const frame = roundFrame(time);
    if (time < 0 || time >= m.durationMs || frame >= m.frameCount) fail(path + 'offsetMs');
    if (a.type === 'move_along_path' && phrase && frame >= phrase.endFrame)
      fail(path+'offsetMs','EMPTY_MOTION');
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
