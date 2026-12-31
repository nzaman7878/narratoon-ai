import { readFileSync } from 'node:fs';
import {
  approve,
  validateTiming,
  type Catalog,
  type Plan,
  type Result,
} from '../../../packages/contracts/src/index.js';
import { frames, phrases } from '../../../packages/visuals/src/router.js';

// A deliberately small installed set for the existing prototype, not the 1.2 registry.
export const routerCatalog: Catalog = {
  templates: new Map([['process_flow', '1.0']]),
  assets: new Map([
    ['network.router', { version: '1.0', slots: ['left'] }],
    ['network.server', { version: '1.0', slots: ['right'] }],
    ['network.packet', { version: '1.0', slots: ['path'] }],
  ]),
};

export function fixture(name: 'v1' | 'v0' | 'timing'): unknown {
  return JSON.parse(readFileSync('packages/contracts/fixtures/router.' + name + '.json', 'utf8'));
}

export function checkRouter(input: unknown): Result<Plan> {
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
  return { ok: true, value: plan };
}
