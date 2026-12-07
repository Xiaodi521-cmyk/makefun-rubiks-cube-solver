// Rubik's Cube solver: three-axis two-phase search, forward and inverse,
// plus a targeted deep run on the worst cube.
//
// Pass 1: Herbert Kociemba's two-phase algorithm (the kit's twophase.mjs,
// MIT, derived from cubejs) is run on the same cube under three different
// choices of the U/D axis (U/D, F/B, R/L): a spatial rotation plus a
// relabelling of the faces turns each axis into the solver's U/D axis, the
// solution is mapped back to the original faces, verified by replay, and the
// shortest of the three is kept. The same is then run on the INVERSE cube,
// again on three axes: the two-phase length of the inverse state can be 1-2
// moves shorter than the forward state's, and inverting that solution gives
// a valid solution of the original cube, again verified by replay.
//
// Pass 2 (targeted deep run): the cube whose pass-1 solution is longest
// gets its three forward axes re-run at a much larger node budget. On the
// practice set the longest pass-1 solutions sit on a phase-1 depth the
// pass-1 budget only partly explores (the 18-move solution of the worst
// cube needs 65M nodes on its F/B axis, where 20M only reaches 20
// moves); the deep run finds it. Which cube is worst is decided from the
// pass-1 lengths alone, so the rule generalises to any drawn set.
//
// The search is strengthened by one extra phase-1 pruning table in
// twophase.mjs: (flip, twist), the distance to fix both orientations
// ignoring permutation and slice, a valid lower bound on the phase-1
// distance. It roughly halves the nodes per phase-1 depth.
//
// Each axis gets a fixed node budget, so the program is deterministic (it
// budgets by work, never by the clock) and runs in about 40 seconds for a
// set of 10 on one CPU, inside the 60-second limit.
//
// The checker pays steeply for length (200 + 800 x (par/moves)^2 per cube).
// On the kit's practice set this scores 725.5 mean points per cube against
// the house baseline's 585.4 (two-phase 1.0.0, first solution, maxLength 22).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { ROTS, faceletPerm } from './rotate.mjs';

const FACES = 'URFDLB';
/** Nodes spent on one forward axis in pass 1. */
const NODES_PER_AXIS = 12000000;
/** Nodes spent on one inverse axis in pass 1. */
const NODES_PER_AXIS_INV = 5000000;
/** Nodes spent on one forward axis of the worst cube in pass 2. */
const NODES_PER_AXIS_DEEP = 65000000;
/** The three representative rotations: U/D axis, F/B axis, R/L axis. */
const AXIS_ROTATIONS = [0, 4, 8];

/** Relabel a rotated facelet string so its centres read U,R,F,D,L,B again. */
function relabel(rotStr) {
  const lam = {};
  for (let fi = 0; fi < 6; fi++) lam[rotStr[9 * fi + 4]] = FACES[fi];
  const str = rotStr.split('').map((ch) => lam[ch]).join('');
  const inv = new Array(6);
  for (let fi = 0; fi < 6; fi++) {
    const oldLetter = Object.keys(lam).find((k) => lam[k] === FACES[fi]);
    inv[fi] = FACES.indexOf(oldLetter);
  }
  return { str, inv };
}

/** The inverse of a cube: permute cubies back, negate corner twists. */
function inverseCube(c) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[c.cp[i]] = i; co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[c.ep[i]] = i; eo[c.ep[i]] = c.eo[i]; }
  return new Cube({ cp, co, ep, eo });
}

/** The inverse of a move list: reverse order, quarter turns flip direction. */
function invertMoves(moves) {
  return moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1));
}

/** One axis run: rotate the target cube to that axis, solve, map back. */
function solveOneAxis(cube, targetFacelets, ri, budget, invert) {
  const perm = faceletPerm(ROTS[ri]);
  const rot = new Array(54);
  for (let i = 0; i < 54; i++) rot[perm[i]] = targetFacelets[i];
  const { str, inv } = relabel(rot.join(''));
  const rc = Cube.fromFacelets(str);
  if (rc === null) return null;
  const r = solve(rc, { maxLength: 22, nodes: budget });
  if (!r.moves) return null;
  let moves = r.moves.map((m) => inv[(m / 3) | 0] * 3 + (m % 3));
  if (invert) moves = invertMoves(moves);
  if (!new Cube(cube).apply(moves).isSolved()) return null;
  return moves;
}

function solvePass1(cube) {
  let best = null;
  const consider = (moves) => {
    if (moves && (best === null || moves.length < best.length)) best = moves;
  };
  const facelets = cube.toFacelets();
  const invFacelets = inverseCube(cube).toFacelets();
  for (const ri of AXIS_ROTATIONS) {
    consider(solveOneAxis(cube, facelets, ri, NODES_PER_AXIS, false));
    consider(solveOneAxis(cube, invFacelets, ri, NODES_PER_AXIS_INV, true));
  }
  if (best === null) {
    // Fallback (never seen in testing): the baseline's own first solution.
    const r = solve(cube, { maxLength: 22, first: true });
    best = r.moves ?? [];
  }
  return best;
}

/** Pass 2: deep forward runs for one cube; keeps the shorter of old and new. */
function solveDeep(cube, best) {
  const facelets = cube.toFacelets();
  for (const ri of AXIS_ROTATIONS) {
    const moves = solveOneAxis(cube, facelets, ri, NODES_PER_AXIS_DEEP, false);
    if (moves && moves.length < best.length) best = moves;
  }
  return best;
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
const ids = readdirSync(I).sort();
const cubes = new Map();
for (const id of ids) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error('cube.txt names no cube');
  cubes.set(id, cube);
}
// Pass 1: every cube at the standard budgets.
const bests = new Map();
for (const id of ids) bests.set(id, solvePass1(cubes.get(id)));
// Pass 2: the worst cube (longest pass-1 solution; ties go to the lowest
// id, so the choice is deterministic) gets the deep forward run on all axes.
let worstId = ids[0];
for (const id of ids) {
  if (bests.get(id).length > bests.get(worstId).length) worstId = id;
}
bests.set(worstId, solveDeep(cubes.get(worstId), bests.get(worstId)));
for (const id of ids) {
  const moves = bests.get(id);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
