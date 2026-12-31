import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkRouter, fixture } from './router-contract.js';

test('invalid router plans fail before the sample creates a render directory', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'router-check-'));
  try {
    const folder = join(cwd, 'packages/contracts/fixtures');
    mkdirSync(folder, { recursive: true });
    const valid = checkRouter(fixture('v1'));
    assert.ok(valid.ok);
    for (const code of ['DUPLICATE_ID', 'BROKEN_ANCHOR']) {
      const input = structuredClone(valid.value);
      const scene = input.scenes[0]!;
      if (code === 'DUPLICATE_ID') scene.objects[1]!.id = scene.objects[0]!.id;
      else scene.phrases.pop();
      writeFileSync(join(folder, 'router.v1.json'), JSON.stringify(input));
      const result = spawnSync(process.execPath, [fileURLToPath(new URL('./sample.js', import.meta.url))], {
        cwd,
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true,
      });
      assert.equal(result.status, 1);
      assert.ok(result.stderr.includes(code + ' scenes[0].'));
      assert.ok(!result.stderr.includes(scene.narration.text));
      assert.ok(!existsSync(join(cwd, 'renders')));
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
