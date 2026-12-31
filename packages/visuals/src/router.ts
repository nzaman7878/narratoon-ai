export const fps = 30;
export const frames = 105;
export const samplesPerFrame = 48000 / fps;
const frame = (ms: number) => Math.floor((ms * fps + 500) / 1000);

// Manually timed phrase boundaries from docs/SCENE-SCHEMA.md.
export const phrases = [
  { start: frame(100), end: frame(1500), caption: 'Router aapki request', speech: 'राउटर आपकी रिक्वेस्ट', speed: 175 },
  { start: frame(1500), end: frame(3400), caption: 'server tak bhejta hai.', speech: 'सर्वर तक भेजता है।', speed: 136 },
] as const;

export function sceneAt(f: number) {
  if (!Number.isInteger(f) || f < 0 || f >= frames) throw new RangeError('Invalid scene frame');
  const [first, second] = phrases;
  const progress = Math.max(0, Math.min(1, (f - second.start) / (second.end - second.start - 1)));
  return {
    caption: phrases.find(p => f >= p.start && f < p.end)?.caption,
    router: f >= first.start,
    server: f >= second.start,
    packet: f >= second.start && f < second.end ? progress : null,
  };
}
