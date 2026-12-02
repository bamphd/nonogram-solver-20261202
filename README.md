# Nonogram Solver — make.fun nonogram-solver-01

[![make.fun](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/bamphd/nonogram-solver-20261202/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/bamphd/nonogram-solver-20261202/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)

Entry for the [make.fun nonogram solver bounty](https://make.fun/bounty/nonogram-solver-01-run-20261202).

An exact nonogram solver in TypeScript (Node 22, standard library only): a
bitset-automaton line solver (forward/backward reachable state sets over
BigInt masks), dirty-line propagation, contradiction probing, and DFS
backtracking. Reads `/input/<id>/puzzle.txt` and writes
`/output/<id>/solution.txt` for each of the 10 instances.

Search is budgeted by line-solve calls (work), never by the clock, spent
smallest-instance-first across the set, so two executions write identical
bytes. Every instance is always answered in the stated format.

Run locally on the practice set:

    mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
