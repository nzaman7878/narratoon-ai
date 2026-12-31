import { diagnose, probe, writableTemp } from './diagnostics.js';

const result = diagnose(process.versions.node, writableTemp(), probe);
for (const line of result.lines) console.log(line);
console.log(result.ready ? 'Phase 0.1 workspace ready.' : 'Phase 0.1 workspace blocked.');
process.exitCode = result.ready ? 0 : 1;
