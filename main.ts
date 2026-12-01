import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { solveSet } from './solver.mjs';

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const cases = readdirSync(input).sort().map(id => ({
  id,
  facelets: readFileSync(join(input, id, 'cube.txt'), 'utf8').trim(),
}));
for (const { id, moves } of solveSet(cases)) {
  mkdirSync(join(output, id), { recursive: true });
  writeFileSync(join(output, id, 'solution.txt'), moves.join(' ') + '\n');
}
