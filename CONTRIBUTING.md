# Contributing

Thanks for taking a look at Akiyama Line. The project is intentionally small: vanilla ES modules,
a vendored Three.js and no build step.

## Run it

```bash
python3 -m http.server 8123
# open http://127.0.0.1:8123/
```

## Before opening a pull request

Run the headless regression suite:

```bash
python3 tools/qa_playtest.py
```

All checks must pass. If you change gameplay behaviour, add or update a check in
`tools/qa_playtest.py` that would fail if the behaviour regressed.

## Style

- Keep physics and scoring constants in `src/tuning.js`; keep gameplay state in `src/game.js`.
- Do not add a bundler or a runtime dependency. Three.js and its addons are vendored.
- New art should have a clear license and a fallback for load failure.
- Keep the Chinese and English READMEs in sync when changing user-facing features.

## Commit messages

Use `feat:`, `fix:`, `perf:`, `docs:` or `chore:` and describe the player-visible change.
