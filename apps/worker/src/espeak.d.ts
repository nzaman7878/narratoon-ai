declare module 'espeak-ng' {
  export default function synth(options: {arguments: string[]}): Promise<{
    FS: {readFile(path: string): Uint8Array};
  }>;
}
