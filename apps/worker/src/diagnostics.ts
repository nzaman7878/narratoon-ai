import { executable } from './media-tools.js';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tools = [
  ['ffmpeg', '-version', '0.2'],
  ['ffprobe', '-version', '0.2'],
  ['mongod', '--version', '2.1'],
] as const;

type Tool = typeof tools[number][0];

export function probe(tool: Tool, flag: string): boolean {
  // Never forward tool output, provider settings or raw OS errors.
  const { status, stdout } = spawnSync(executable(tool), [flag], {
    shell: false, windowsHide: true, timeout: 4000, maxBuffer: 65536,
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
  });
  const marker = tool === 'mongod' ? 'db version' : tool + ' version';
  return status === 0 && stdout?.startsWith(marker);
}

export function writableTemp(root = tmpdir()): boolean {
  try {
    const directory = mkdtempSync(join(root, 'narratoon-'));
    rmdirSync(directory);
    return true;
  } catch {
    return false;
  }
}

export function diagnose(node: string, writable: boolean, available: typeof probe) {
  const [major, minor] = node.split('.');
  const supported = major === '22' && Number(minor) >= 19;
  const lines = [
    supported ? 'Node.js OK' : 'Node.js unsupported. Install Node.js 22.19.0 or later 22.x.',
    writable ? 'Temporary storage OK' : 'Temporary storage failed. Check write access and disk space.',
    'Gemini disabled (manual mode).',
  ];
  for (const [tool, flag, phase] of tools) {
    lines.push(available(tool, flag)
      ? tool + ' available'
      : tool + ' missing or unavailable. Install and add to PATH before phase ' + phase + '.');
  }
  return { ready: supported && writable, lines };
}
