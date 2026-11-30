level: patch

- **Processes round 2026-11-29**: the ideas agent's "weakest finish" now counts each one-player game whole instead of splitting it by difficulty (`weakFinish` in `tools/agents/ideas.mjs`, with its test). A game records its difficulty only when it ends, so the split showed 0 % finished on the base game and 100 % on each difficulty (Paint Mines, Plots). The changelog was collected and the end-to-end durations refreshed.
