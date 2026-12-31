import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { diagnose, writableTemp } from './diagnostics.js';

test('missing future dependencies are actionable and do not block manual setup', () => {
  const result = diagnose('22.19.0', true, () => false);
  assert.equal(result.ready, true);
  for (const tool of ['ffmpeg', 'ffprobe', 'mongod']) {
    assert.ok(result.lines.some(line => line.startsWith(tool + ' missing') && line.includes('PATH')));
  }
});

test('required failures block startup even when tools are available', () => {
  for (const version of ['20.19.0', '22.18.0', '23.0.0']) {
    assert.equal(diagnose(version, true, () => true).ready, false);
  }
  const result = diagnose('22.19.0', false, () => true);
  assert.equal(result.ready, false);
  assert.ok(result.lines.includes('ffprobe available'));
});

test('temporary probe cleans up and handles nonexistent roots', () => {
  const root = mkdtempSync(join(tmpdir(), 'workspace-test-'));
  try {
    assert.ok(writableTemp(root));
    assert.equal(writableTemp(join(root, 'absent')), false);
    assert.deepEqual(readdirSync(root), []);
  } finally {
    rmdirSync(root);
  }
});

test('CLI remains manual with an empty PATH and ignores provider settings', () => {
  for (const value of ['', 'synthetic-test-marker']) {
    const run = spawnSync(process.execPath, [fileURLToPath(new URL('./check.js', import.meta.url))], {
      encoding: 'utf8', env: { PATH: '', SystemRoot: process.env.SystemRoot,
        TEMP: tmpdir(), TMPDIR: tmpdir(), GEMINI_API_KEY: value },
    });
    assert.equal(run.status, 0);
    assert.ok(run.stdout.includes('Gemini disabled'));
    assert.ok(!run.stdout.includes('synthetic-test-marker'));
    assert.ok(!run.stderr);
  }
});
