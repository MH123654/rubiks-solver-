// Rubik's cube solver entry for make.fun rubiks-cube-solver-01.
// Same two-phase engine as the house baseline (cubejs 1.3.2 port, MIT), but instead of
// stopping at the first solution of at most 22 moves, it keeps searching for shorter
// ones until a fixed node budget is spent. The budget counts search nodes, never the
// clock, so two runs on the same input produce byte-identical outputs.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const NODES = Number(process.env.SOLVER_NODES ?? 30000000);
initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const { moves } = solve(cube, { maxLength: 22, nodes: NODES });
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
