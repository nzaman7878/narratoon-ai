import { readFileSync } from 'node:fs';
import {
  approve,
  validateTiming,
  type Plan,
  type Result,
} from '../../../packages/contracts/src/index.js';
import { frames, phrases } from '../../../packages/visuals/src/router.js';

import { catalog as routerCatalog } from '../../../packages/visuals/src/registry.js';

export function fixture(name: 'v1' | 'v0' | 'timing'): unknown {
  return JSON.parse(readFileSync('packages/contracts/fixtures/router.' + name + '.json', 'utf8'));
}

import type {VisualScene} from '../../../packages/visuals/src/templates.js';

export function checkRouter(input: unknown): Result<Plan> {
  const prepared = prepareRouter(input);
  return prepared.ok ? {ok:true,value:prepared.value.plan} : prepared;
}

export function prepareRouter(input: unknown): Result<{plan:Plan; data:VisualScene}> {
  const approved = approve(input, routerCatalog);
  if (!approved.ok) return approved;
  const { plan } = approved.value;
  const scene = plan.scenes[0]!;
  const measured = validateTiming(scene, fixture('timing'));
  if (!measured.ok) return measured;
  const { manifest, eventFrames } = measured.value;
  if (
    plan.scenes.length !== 1 ||
    manifest.frameCount !== frames ||
    manifest.phrases.length !== phrases.length ||
    eventFrames.join() !== [phrases[0].start, phrases[1].start, phrases[1].start].join() ||
    phrases.some(
      (p, i) =>
        p.start !== manifest.phrases[i]!.startFrame ||
        p.end !== manifest.phrases[i]!.endFrame ||
        p.caption !== scene.phrases[i]!.displayText,
    )
  ) {
    return { ok: false, errors: [{ code: 'FIXTURE_MISMATCH', field: 'scenes' }] };
  }
  return {ok:true,value:{plan,data:{
    scene,pins:approved.value.pins,eventFrames,phrases:manifest.phrases,frames:manifest.frameCount,
  }}};
}
