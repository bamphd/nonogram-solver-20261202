# Nonogram Solver — make.fun nonogram-solver-01

[![make.fun](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/bamphd/nonogram-solver-20261202/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202/leaderboard)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/bamphd/nonogram-solver-20261202/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)

Entry for the [make.fun nonogram solver bounty](https://make.fun/bounty/nonogram-solver-01-run-20261202).

Exact nonogram solver (Node 22, standard library only): belief propagation over the
row/column factor graph guides a DFS with exact bitset-automaton line-solver propagation.
Reads `/input/<id>/puzzle.txt`, writes `/output/<id>/solution.txt` for all 10 instances.
Search is budgeted by line-solve calls, never the clock, so two executions write
identical bytes.

    mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
