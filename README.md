# Three-axis Rubik's Cube solver

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026"
($150, 50 places). One program, `main.ts`, answers a set of 10 scrambled
3x3x3 cubes in one run, in the half-turn metric, inside 60 seconds on one CPU.

## How it works

Kociemba's two-phase algorithm (the kit's `twophase.mjs`, MIT, derived from
cubejs 1.3.2) is run on the same cube under three different choices of the
U/D axis (U/D, F/B, R/L). A spatial rotation plus a relabelling of the faces
(`rotate.mjs`) turns each axis into the solver's U/D axis; the solution is
mapped back to the original faces, verified by replay, and the shortest of
the three is kept. Each forward axis gets a fixed budget of 20,000,000
search nodes.

The same is then run on the INVERSE cube, again on three axes, at
5,000,000 nodes per axis: the two-phase length of the inverse state can be
1-2 moves shorter than the forward state's, and inverting that solution
gives a valid solution of the original cube, again verified by replay.
The inverse wins are found early, so 5M keeps them all. A left-right
mirror variant was tried and dropped: it never beat the best solution on
any practice cube.

The program is deterministic: it budgets by work, never by the clock, and
two executions write the same bytes. Runtime about 36 seconds for a set of
10 on one CPU, inside the 60-second limit.

The shortest two-phase solution depends on the axis, and the best axis is
usually 1-2 moves shorter than the default one. The checker pays steeply
for length (200 + 800 x (par/moves)^2 per cube), so that is worth a lot.

## Results on the kit's practice set (official scorer)

| solver | mean points per cube | score |
|---|---|---|
| house baseline, two-phase 1.0.0 (first solution, <=22 moves) | 585.4 | 585,410 |
| this entry (3 axes x 20M forward + 3 axes x 5M inverse) | 716.3 | 716,323 |

Lengths on the practice set: 19, 20, 19, 19, 19, 19, 20, 18, 19, 16 moves
(par 16, 14, 15, 14, 16, 14, 16, 15, 15, 15). Runtime about 36 seconds for
the set on one CPU. Verified twice with the kit's official scorer:
score 716,323, passed 1, answered 10/10, outputs byte-identical across runs.

## Files

- `main.ts` — the entry: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt` for each of the 10 instances.
- `cube.mjs`, `twophase.mjs` — the kit's cubie model and two-phase solver
  (MIT; see `NOTICE` for the upstream copyright lines). `twophase.mjs`
  carries one addition: a `tables()` export used during development only.
- `rotate.mjs` — the 24 spatial rotations as facelet permutations, written
  for this entry.
- `LICENSE`, `NOTICE` — MIT licence and upstream attributions.

makefun anchor 30f06d695e1ad4bf08f4d329447d244868063cd0 round 34612508
