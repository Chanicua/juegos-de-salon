---
name: fork-preview
description: Preview-first workflow for work on a fork of Juegos de Salón (origin is not ellokojavi/juegos-de-salon). Use at the start of every request that changes the site in a fork: the change is pushed to the fork's branch and shown on the fork's own GitHub Pages link before anything is proposed upstream. Never open a PR to ellokojavi/juegos-de-salon unless the user explicitly asks.
---

# Preview first, on the fork

Applies when `git remote get-url origin` is a fork (for example `Chanicua/juegos-de-salon`), not
`ellokojavi/juegos-de-salon`. It overrides CLAUDE.md's "always open the PR and drive it to merge" for the
upstream repo: **no PR to ellokojavi until the user says so** ("mándalo a el loko", "send it upstream").

## Every request

1. Make the change on the session branch, run the `*.test.mjs` it touches.
2. Check it locally first: `python3 -m http.server 8790 -d public` and open the changed screen with
   Playwright; screenshot it for the user.
3. Commit and push to **origin (the fork)** only. `.github/workflows/fork-preview.yml` publishes the branch to
   `https://<fork-owner>.github.io/juegos-de-salon/<branch>/` (lowercase, non `a-z0-9-` → `-`) about
   two minutes later (Actions → Fork preview shows the link in its summary).
4. Give the user the direct link to the changed screen (e.g. `.../<branch>/hangman/`) plus the screenshots.
   **Every visual change ends with that link, unasked** (the fork owner, 2026-11-29: «Always bring me a preview
   link at the end of a visual change»): wait until `gh-pages` holds the pushed commit (`git fetch origin gh-pages`
   and its last commit names the branch at your HEAD), then put the link last in your reply. Add `?order=…` or
   another address option when it opens straight on what changed.
5. Iterate on the same branch: each push updates the same link.
6. Only when the user approves and asks, open the PR to `ellokojavi/juegos-de-salon`.

## Once per fork

- Actions tab → enable workflows (forks start with them off).
- Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / `(root)` (the branch appears after
  the first run).
- Notes: the preview uses the real Firebase (rooms are real); `publish.yml` never deploys a fork's
  branch, and the CNAME is left out so the fork never claims juegosdesalon.cl.
