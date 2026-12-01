import min2phase from './min2phase.cjs';

export const defaults = Object.freeze({
  initialNodes: 1_000_000,
  sandwichPool: 13_500_000,
  sandwichNodes: 4_500_000,
  splitPool: 32_000_000,
});

const sixViews = [0, 3, 1, 4, 2, 5];
const splitLayers = [
  [13, 2], [13, 3], [13, 4], [13, 5], [13, 6],
  [14, 3], [14, 4], [14, 5], [14, 6], [14, 7],
  [15, 5], [15, 6], [15, 7],
];

let tablesReady = false;

export function solveSet(cases, config = defaults, observer = {}) {
  if (!tablesReady) {
    min2phase.initFull();
    min2phase.compactTables();
    min2phase.initStrong(8, true);
    min2phase.initPhase2Tail(6);
    tablesReady = true;
  }
  observer.ready?.();

  const search = new min2phase.Search();
  const results = cases.map(({ id, facelets }) => ({ id, facelets, moves: null, nodes: 0 }));
  const standard = {
    minPhase1: 7, startDepth: 0, stopDepth: Infinity, viewMask: 63,
    exactPre: -1, fastStrong: false, oppositePre: false,
    useStrong: true, usePhase2Tail: true,
  };
  const sandwich = { ...standard, fastStrong: true, oppositePre: true };

  function attempt(cube, settings, label, ceiling = 22) {
    observer.start?.(cube.id, label);
    Object.assign(search, settings);
    search.improvements = observer.step ? [] : null;
    const hasSolution = cube.moves !== null;
    const maxDepth = hasSolution ? cube.moves.length - 1 : ceiling;
    const text = search.solution(cube.facelets, maxDepth, Infinity, hasSolution ? Infinity : 0);
    if (!text.startsWith('Error')) cube.moves = text.match(/\S+/g) ?? [];
    else if (!hasSolution && !/^Error [78]$/.test(text)) throw new Error(cube.id + ': ' + text);
    cube.nodes += search.nodes;
    observer.step?.({
      id: cube.id, label, nodes: search.nodes, depth: search.length1, view: search.urfIdx,
      probes: search.probe, moves: cube.moves?.length, improvements: search.improvements,
    });
    return search.nodes;
  }

  for (const cube of results) {
    const fallback = { ...standard, targetLength: 0, useStrong: false, usePhase2Tail: false };
    attempt(cube, { ...fallback, workLimit: 500_000 }, 'fallback');
    if (cube.moves === null) {
      attempt(cube, { ...fallback, workLimit: 1_000_000 }, 'retry', 25);
      if (cube.moves === null) throw new Error(cube.id + ': legal cube exceeded the fallback work limit');
    }
    if (cube.moves.length > 16) {
      attempt(cube, { ...standard, workLimit: config.initialNodes, targetLength: 16 }, 'six-views');
    }
  }

  // Use the lengths already found to distribute work across the batch.
  const pending = results.filter(cube => cube.moves.length >= 17).sort((a, b) =>
    b.moves.length - a.moves.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const weights = pending.map(cube => cube.moves.length >= 18 ? 3 : 1);
  let remainingWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let reserve = config.sandwichPool;
  for (const [i, cube] of pending.entries()) {
    const grant = Math.min(config.sandwichNodes, Math.floor(reserve * weights[i] / remainingWeight));
    if (grant < 1000) break;
    remainingWeight -= weights[i];
    reserve -= attempt(cube,
      { ...sandwich, workLimit: grant, minPhase1: 6, targetLength: 17 }, 'sandwich');
  }

  // Each slice searches a distinct pair of phase-one lengths. Advance all
  // unsolved targets across the six views before starting the next slice.
  reserve = config.splitPool;
  for (const [i, [depth, pre]] of splitLayers.entries()) {
    const candidates = results.filter(cube => cube.moves.length >= 18);
    if (candidates.length === 0) break;
    const grant = Math.floor(reserve / (candidates.length * sixViews.length * (splitLayers.length - i)));
    if (grant < 1000) break;
    for (const view of sixViews) {
      for (const cube of candidates) {
        if (cube.moves.length < 18) continue;
        reserve -= attempt(cube, {
          ...sandwich, workLimit: grant, minPhase1: depth - pre, startDepth: depth,
          stopDepth: depth, viewMask: 1 << view, exactPre: pre, targetLength: 17,
        }, 'split');
      }
    }
  }
  return results;
}
