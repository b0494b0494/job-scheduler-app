---
name: verify-change
description: Use before reporting work on this repository as done, or when `npm run verify`, the Stop hook or CI fails.
---

1. Run `npm run verify` from the repository root.
2. On failure, fix the first failing stage and run it again. Stages: Biome, tsc, Vitest,
   OpenSpec validation, build, ruff, pytest.
3. Change the code, not the check. Do not add ignore comments, loosen configs or delete tests
   unless the user agrees.
4. `verify` does not start the app. For UI or data-flow changes, run it as in `STARTUP.md` and
   try the changed screen, or say that you could not.
5. Report what ran and what did not.
