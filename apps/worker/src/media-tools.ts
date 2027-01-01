import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export function executable(name: string) {
  if (process.argv.includes('--system-media') && ['ffmpeg','ffprobe'].includes(name)) return name;
  if (process.platform === 'win32' && process.arch === 'x64' && ['ffmpeg','ffprobe'].includes(name)) {
    const resolve = createRequire(import.meta.url).resolve;
    try {
      const renderer = resolve('@remotion/renderer');
      const bin = resolve('@remotion/compositor-win32-x64-msvc', {paths: [dirname(renderer)]});
      return join(dirname(bin), name + '.exe');
    } catch {
      // The workspace check also works with standalone system binaries.
    }
  }
  return name;
}
