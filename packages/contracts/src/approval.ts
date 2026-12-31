import { templateRules } from './templates.js';
import { readPlan, type Plan, type Scene, type Result, type FieldError } from './scene.js';

export type Catalog = {
  templates: ReadonlyMap<Scene['template'], string>;
  assets: ReadonlyMap<string, { version: string; slots: readonly string[]; type?: string; sizes?: readonly string[] }>;
  sources?: ReadonlySet<string>;
};
export type Approval = {
  plan: Plan;
  pins: { templates: Record<string, string>; assets: Record<string, string> };
};
const normalize = (s: string) => s.trim().replace(/\s+/gu, ' ');
const supported = { english: ['latin'], hindi: ['devanagari'], hinglish: ['roman', 'mixed'] };

export function approve(input: unknown, catalog: Catalog): Result<Approval> {
  const parsed = readPlan(input);
  if (!parsed.ok) return parsed;
  const plan = parsed.value;
  const errors: FieldError[] = [];
  const templates = new Map<string, string>(),
    assets = new Map<string, string>();
  if (!supported[plan.language].includes(plan.captionScript))
    errors.push({ field: 'captionScript', code: 'LANGUAGE_REQUIRED' });
  const scenes = new Set<string>();
  plan.scenes.forEach((s, i) => {
    const fail = (path: string, code = 'BROKEN_ANCHOR') =>
      errors.push({ field: 'scenes[' + i + '].' + path, code });
    if (scenes.has(s.id)) fail('id', 'DUPLICATE_ID');
    scenes.add(s.id);
    if (s.order !== i + 1) fail('order', 'INVALID_ORDER');
    if (s.language !== plan.language) fail('language', 'LANGUAGE_MISMATCH');
    if (s.captionScript !== plan.captionScript) fail('captionScript', 'LANGUAGE_MISMATCH');
    const rule = templateRules[s.template];
    const version = catalog.templates.get(s.template);
    if (!version) fail('template', 'TEMPLATE_UNAVAILABLE');
    else templates.set(s.template, version);
    s.sourceRefs?.forEach((ref, j) => {
      if (!catalog.sources?.has(ref)) fail('sourceRefs[' + j + ']', 'UNKNOWN_SOURCE');
    });

    const phrases = new Map<string, number>();
    s.phrases.forEach((p, j) => {
      if (phrases.has(p.id)) fail('phrases[' + j + '].id', 'DUPLICATE_ID');
      phrases.set(p.id, j);
    });
    if (normalize(s.phrases.map((p) => p.spokenText).join(' ')) !== normalize(s.narration.text))
      fail('narration.text', 'PHRASE_COVERAGE');
    const used = new Map<string, { start: number; end: number }[]>();
    s.narration.pronunciations.forEach((r, j) => {
      const path = 'narration.pronunciations[' + j + '].';
      const index = phrases.get(r.phraseId);
      if (index === undefined) return fail(path + 'phraseId');
      const text = normalize(s.phrases[index]!.spokenText),
        term = normalize(r.written);
      const start = text.indexOf(term),
        end = start + term.length;
      const ranges = used.get(r.phraseId) ?? [];
      if (
        start < 0 ||
        start !== text.lastIndexOf(term) ||
        ranges.some((x) => start < x.end && end > x.start)
      )
        return fail(path + 'written', 'AMBIGUOUS_PRONUNCIATION');
      ranges.push({ start, end });
      used.set(r.phraseId, ranges);
    });

    const objects = new Map<string, string>(),
      slots = new Set<string>();
    s.objects.forEach((o, j) => {
      const path = 'objects[' + j + '].';
      if (objects.has(o.id)) fail(path + 'id', 'DUPLICATE_ID');
      objects.set(o.id, o.slot);
      if (slots.has(o.slot)) fail(path + 'slot', 'OCCUPIED_SLOT');
      slots.add(o.slot);
      const asset = catalog.assets.get(o.asset);
      if (!asset?.version) fail(path + 'asset', 'ASSET_UNAVAILABLE');
      else assets.set(o.asset, asset.version);
      if (!rule.slots.includes(o.slot) || (asset && !asset.slots.includes(o.slot)))
        fail(path + 'slot', 'INCOMPATIBLE_SLOT');
      if (o.asset==='primitive.label' && !o.label.trim()) fail(path+'label','REQUIRED');
      if (o.slot==='path' && !s.animations.some(a=>a.objectId===o.id &&
        a.type===(asset?.type==='connector'?'connect':'move_along_path')))
        fail(path+'slot','UNUSED_PATH');
      if (o.sizePreset && !asset?.sizes?.includes(o.sizePreset)) fail(path + 'sizePreset', 'UNKNOWN_SIZE');
    });

    if(rule.required.some(slot=>!slots.has(slot))) fail('objects','MISSING_SLOT');
    s.animations.forEach((a, j) => {
      const path = 'animations[' + j + '].';
      const anchor = phrases.get(a.anchorPhraseId);
      if (anchor === undefined) fail(path + 'anchorPhraseId');
      else if (
        a.wordSpan &&
        (a.wordSpan.start >= a.wordSpan.end ||
          a.wordSpan.end > normalize(s.phrases[anchor]!.spokenText).split(' ').length)
      )
        fail(path + 'wordSpan', 'INVALID_SPAN');
      if (!objects.has(a.objectId)) fail(path + 'objectId');
      const motion = a.type === 'move_along_path';
      const edge = motion || a.type === 'connect';
      if (!rule.animations.includes(a.type)) fail(path+'type','INVALID_ANIMATION');
      if(objects.get(a.objectId)==='path' && !edge) fail(path+'objectId','INCOMPATIBLE_SLOT');
      if (motion && objects.has(a.objectId) && objects.get(a.objectId) !== 'path')
        fail(path + 'objectId', 'INCOMPATIBLE_SLOT');
      for (const key of ['from', 'to'] as const) {
        const endpoint = a[key];
        if (!edge) {
          if (endpoint !== undefined) fail(path + key, 'UNEXPECTED_ENDPOINT');
        } else if (
          !endpoint ||
          !objects.has(endpoint) ||
          objects.get(endpoint)==='path' ||
          (key === 'to' && endpoint === a.from) ||
          (motion && endpoint === a.objectId)
        )
          fail(path + key);
        // Reject known ordering errors now. Exact offsets are checked after alignment.
        else if (
          !s.animations.some((e) => {
            if (e.objectId !== endpoint || e.type !== 'reveal') return false;
            const reveal = phrases.get(e.anchorPhraseId);
            return (
              reveal === undefined ||
              anchor === undefined ||
              reveal <= anchor ||
              (e.offsetMs ?? 0) < (a.offsetMs ?? 0) ||
              !!a.wordSpan
            );
          })
        )
          fail(path + key, 'HIDDEN_ENDPOINT');
      }
    });
  });
  return errors.length
    ? { ok: false, errors }
    : {
        ok: true,
        value: {
          plan,
          pins: {
            templates: Object.fromEntries(templates),
            assets: Object.fromEntries(assets),
          },
        },
      };
}
