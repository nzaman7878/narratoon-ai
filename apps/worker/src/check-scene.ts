import { checkRouter, fixture } from './router-contract.js';
import type { Scene } from '../../../packages/contracts/src/index.js';

function check() {
  const valid = checkRouter(fixture('v1'));
  const migrated = checkRouter(fixture('v0'));
  if (!valid.ok || !migrated.ok) throw new Error('Fixture failed');
  console.log('Approved v1 and migrated v0. Router packet starts at frame 45.');
  const cases: [string, string, (s: Scene) => void][] = [
    [
      'duplicate',
      'objects[1].id',
      (s) => {
        s.objects[1]!.id = s.objects[0]!.id;
      },
    ],
    [
      'remove-p2',
      'animations[2].anchorPhraseId',
      (s) => {
        s.phrases.pop();
      },
    ],
    [
      'endpoint',
      'animations[2].to',
      (s) => {
        s.animations[2]!.to = 'missing';
      },
    ],
    [
      'template',
      'template',
      (s) => {
        Object.assign(s,{template:'uninstalled'});
      },
    ],
    [
      'asset',
      'objects[0].asset',
      (s) => {
        s.objects[0]!.asset = 'network.missing';
      },
    ],
    [
      'markup',
      'objects[0].label',
      (s) => {
        s.objects[0]!.label = '<svg/>';
      },
    ],
  ];
  for (const [name, field, change] of cases) {
    const input = structuredClone(valid.value);
    change(input.scenes[0]!);
    const result = checkRouter(input);
    if (result.ok || !result.errors.some((e) => e.field === 'scenes[0].' + field))
      throw new Error('Unexpected result');
    for (const e of result.errors) console.log('Blocked', name, e.code, e.field);
  }
}

try {
  check();
} catch {
  console.error('Scene contract check failed. Run npm test from the repository root.');
  process.exitCode = 1;
}
