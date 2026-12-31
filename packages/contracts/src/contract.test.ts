import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  approve,
  readDraft,
  readPlan,
  validateTiming,
  type Plan,
  type Result,
  type Scene,
} from './index.js';

const catalog = {
  templates: new Map([['process_flow' as const, '1.0']]),
  assets: new Map([
    ['network.router', { version: '1.0', slots: ['left'] }],
    ['network.server', { version: '1.0', slots: ['right'] }],
    ['network.packet', { version: '1.0', slots: ['path'] }],
  ]),
};
const fixture = (name: string) =>
  JSON.parse(readFileSync('packages/contracts/fixtures/router.' + name + '.json', 'utf8'));
const plan = (): Plan => fixture('v1');
function value<T>(r: Result<T>) {
  assert.ok(r.ok);
  return r.value;
}
function blocked(r: Result<unknown>, field: string, code: string) {
  assert.ok(!r.ok);
  assert.ok(
    r.errors.some((e) => e.field === field && e.code === code),
    field + ' ' + code,
  );
}
function change(edit: (scene: Scene) => void) {
  const p = plan();
  edit(p.scenes[0]!);
  return approve(p, catalog);
}

test('legacy reader migrates a copy, preserves IDs and reads v1 idempotently', () => {
  const before = fixture('v0'),
    snapshot = structuredClone(before);
  const current = value(readPlan(before));
  assert.deepEqual(before, snapshot);
  assert.deepEqual(current, plan());
  assert.deepEqual(value(readPlan(current)), current);
  assert.deepEqual(value(approve(before, catalog)), value(approve(current, catalog)));
  blocked(readPlan({ ...current, schemaVersion: 2 }), 'schemaVersion', 'UNSUPPORTED_VERSION');
  blocked(readPlan({ ...before, unknown: true }), '$', 'UNKNOWN_FIELD');
  const legacy = fixture('v0');
  legacy.scenes[0].phrases[0].displayText = 'conflict';
  blocked(readPlan(legacy), 'scenes[0].phrases[0]', 'UNKNOWN_FIELD');
});

test('strict draft permits incomplete edits, approval requires a complete plan', () => {
  const draft = { schemaVersion: 1, title: '', scenes: [{ phrases: [{ id: 'p1', displayText: '' }] }] };
  assert.ok(readDraft(draft).ok);
  assert.ok(!approve(draft, catalog).ok);
  blocked(
    readDraft({ schemaVersion: 1, scenes: [{ objects: [{ style: 'unused' }] }] }),
    'scenes[0].objects[0]',
    'UNKNOWN_FIELD',
  );
  assert.equal(
    value(approve({ ...plan(), audience: undefined }, catalog)).plan.audience,
    'General audience',
  );
  blocked(approve({ ...plan(), title: '  ' }, catalog), 'title', 'REQUIRED');
});

test('T03 duplicate objects and deleted p2 report every affected field', () => {
  blocked(
    change((s) => {
      s.objects[1]!.id = 'r';
    }),
    'scenes[0].objects[1].id',
    'DUPLICATE_ID',
  );
  const result = change((s) => {
    s.phrases.pop();
  });
  blocked(result, 'scenes[0].narration.text', 'PHRASE_COVERAGE');
  for (const i of [1, 2])
    blocked(result, 'scenes[0].animations[' + i + '].anchorPhraseId', 'BROKEN_ANCHOR');
  blocked(
    change((s) => {
      s.phrases[1]!.id = 'p1';
    }),
    'scenes[0].phrases[1].id',
    'DUPLICATE_ID',
  );
});

test('T03 endpoints must be distinct, local, present and revealed', () => {
  for (const to of ['outside', 'r', 'p', undefined]) {
    blocked(
      change((s) => {
        s.animations[2]!.to = to;
      }),
      'scenes[0].animations[2].to',
      'BROKEN_ANCHOR',
    );
  }
  blocked(
    change((s) => {
      s.animations.splice(1, 1);
    }),
    'scenes[0].animations[1].to',
    'HIDDEN_ENDPOINT',
  );
  blocked(
    change((s) => {
      s.animations[1]!.objectId = 'other';
    }),
    'scenes[0].animations[1].objectId',
    'BROKEN_ANCHOR',
  );
});

test('T03 registry membership, compatible slots, allowed behaviors and pins', () => {
  blocked(
    change((s) => {
      s.template = 'hook';
    }),
    'scenes[0].template',
    'TEMPLATE_UNAVAILABLE',
  );
  blocked(
    change((s) => {
      s.objects[0]!.asset = 'unavailable';
    }),
    'scenes[0].objects[0].asset',
    'ASSET_UNAVAILABLE',
  );
  const collision = change((s) => {
    s.objects[0]!.slot = 'right';
  });
  blocked(collision, 'scenes[0].objects[0].slot', 'INCOMPATIBLE_SLOT');
  blocked(collision, 'scenes[0].objects[1].slot', 'OCCUPIED_SLOT');
  blocked(
    change((s) => {
      s.objects[0]!.sizePreset = 'unknown';
    }),
    'scenes[0].objects[0].sizePreset',
    'UNKNOWN_SIZE',
  );
  const installed = structuredClone(catalog);
  const { pins } = value(approve(plan(), installed));
  installed.assets.get('network.router')!.version = '2.0';
  assert.equal(pins.assets['network.router'], '1.0');
  assert.equal(pins.templates.process_flow, '1.0');
});

test('T03 rejects markup, remote URLs and style or code input without echoing it', () => {
  for (const label of [
    '<svg/>',
    '<script>bad()</script>',
    'https://example.invalid',
    'a{color:red}',
    'alert(1)',
  ]) {
    const r = change((s) => {
      s.objects[0]!.label = label;
    });
    blocked(r, 'scenes[0].objects[0].label', 'UNSAFE_CONTENT');
    assert.ok(!JSON.stringify(r).includes(label));
  }
  const r = approve({ ...plan(), untrustedKey: 'untrustedValue' }, catalog);
  blocked(r, '$', 'UNKNOWN_FIELD');
  assert.ok(!JSON.stringify(r).includes('untrusted'));
});

test('language pairs, consecutive scene order and stable IDs', () => {
  for (const [language, captionScript] of [
    ['english', 'latin'],
    ['hindi', 'devanagari'],
    ['hinglish', 'mixed'],
    ['hinglish', 'roman'],
  ]) {
    const p = plan();
    Object.assign(p, { language, captionScript });
    Object.assign(p.scenes[0]!, { language, captionScript });
    assert.ok(approve(p, catalog).ok);
  }
  blocked(approve({ ...plan(), captionScript: 'latin' }, catalog), 'captionScript', 'LANGUAGE_REQUIRED');
  blocked(
    change((s) => {
      s.language = 'english';
    }),
    'scenes[0].language',
    'LANGUAGE_MISMATCH',
  );
  const p = plan();
  p.scenes.push(structuredClone(p.scenes[0]!));
  const r = approve(p, catalog);
  blocked(r, 'scenes[1].id', 'DUPLICATE_ID');
  blocked(r, 'scenes[1].order', 'INVALID_ORDER');
});

test('narration whitespace, pronunciation scope and display text are independent', () => {
  assert.ok(
    change((s) => {
      s.narration.text = s.narration.text.replace(' ', '  \n');
      s.phrases[0]!.displayText = 'Router आपकी request';
      s.narration.pronunciations.push({ phraseId: 'p1', written: 'Router', spoken: 'rou-ter' });
    }).ok,
  );
  blocked(
    change((s) => {
      s.narration.pronunciations.push({ phraseId: 'p1', written: 'a', spoken: 'eh' });
    }),
    'scenes[0].narration.pronunciations[0].written',
    'AMBIGUOUS_PRONUNCIATION',
  );
  blocked(
    change((s) => {
      s.sourceRefs = ['missing'];
    }),
    'scenes[0].sourceRefs[0]',
    'UNKNOWN_SOURCE',
  );
});

test('grapheme budgets count a combined character once and reject a third caption line', () => {
  assert.ok(
    change((s) => {
      s.objects[0]!.label = 'कि'.repeat(48);
    }).ok,
  );
  blocked(
    change((s) => {
      s.objects[0]!.label = 'कि'.repeat(49);
    }),
    'scenes[0].objects[0].label',
    'LABEL_LIMIT',
  );
  for (const text of ['one\ntwo\nthree', 'a'.repeat(241)]) {
    blocked(
      change((s) => {
        s.phrases[0]!.displayText = text;
      }),
      'scenes[0].phrases[0].displayText',
      'CAPTION_LIMIT',
    );
  }
});

test('measured timing stays separate and resolves same-frame reveal before motion', () => {
  const scene = plan().scenes[0]!;
  scene.estimatedDurationMs = 1;
  scene.animations.reverse();
  const copy = structuredClone(scene);
  const measured = value(validateTiming(scene, fixture('timing')));
  assert.deepEqual(measured.eventFrames, [45, 45, 3]);
  assert.equal(measured.manifest.globalStartFrame + measured.eventFrames[0]!, 351);
  assert.deepEqual(scene, copy);
  scene.animations[0]!.offsetMs = -100;
  blocked(validateTiming(scene, fixture('timing')), 'animations[0].to', 'HIDDEN_ENDPOINT');
  scene.animations[0]!.offsetMs = 2000;
  blocked(validateTiming(scene, fixture('timing')), 'animations[0].offsetMs', 'INVALID_TIMING');
});

test('timing rejects missing coverage, overlaps, collapsed frames and invalid bounds', () => {
  const scene = plan().scenes[0]!;
  for (const patch of [
    { startMs: 1499 },
    { endMs: 1501, endFrame: 45 },
    { startFrame: 44 },
    { endMs: 3501 },
    { id: 'p1' },
  ]) {
    const m = fixture('timing');
    Object.assign(m.phrases[1], patch);
    assert.ok(!validateTiming(scene, m).ok);
  }
  const m = fixture('timing');
  m.phrases.pop();
  blocked(validateTiming(scene, m), 'phrases', 'PHRASE_COVERAGE');
});

test('word spans require a bounded range and explicit fallback for phrase-only timing', () => {
  blocked(
    change((s) => {
      s.animations[0]!.wordSpan = { start: 1, end: 4 };
    }),
    'scenes[0].animations[0].wordSpan',
    'INVALID_SPAN',
  );
  const scene = value(
    change((s) => {
      s.animations[0]!.wordSpan = { start: 0, end: 1 };
    }),
  ).plan.scenes[0]!;
  const m = fixture('timing');
  blocked(validateTiming(scene, m), 'animations[0].wordSpan', 'REVIEW_REQUIRED');
  assert.ok(validateTiming(scene, { ...m, reviewedPhraseFallbacks: [0] }).ok);
});
