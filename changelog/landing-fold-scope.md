level: patch

- **Tools: the cover check measures only what a branch changed.** Run by hand with no options, `landing-fold.mjs` now checks only the game covers the branch touched, in seconds. It checks every cover (about 25 minutes) only with `--all`, or when a shared page file changes them all. CI is unchanged. A session had run the whole check before every push of a one-game lab change.
