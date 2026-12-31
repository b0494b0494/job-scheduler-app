---
name: improve-loop
description: Use when the user asks to run a lap of the improvement loop, to decide what to improve next, or to refresh the app's concept.
---

One lap changes one thing. Read `docs/loop/README.md` first.

1. **Measure.** Run `npm run verify`. If a model server is running, run the eval as described in
   `llm-service/evals/README.md`. Read `docs/loop/backlog.md` and the last journal entry.
2. **Choose.** Add new findings to the backlog with their evidence. Propose up to three items
   and ask the user to pick one. Do not pick for them.
3. **Change.** Behaviour changes go through OpenSpec. Keep the diff to that one item, including
   its documents: the spec, the design doc and `ARCHITECTURE.md` change together with the code.
4. **Verify.** `npm run verify`, then the same measurement as step 1. Then read what you changed
   against its spec, design doc and `ARCHITECTURE.md`, and fix any mismatch. `verify` checks the
   form of specs, not whether they are true.
5. **Record.** Append to `docs/loop/journal.md`, including results that got worse.
   Update the backlog status.

Stop after three failed `verify` runs in a row and explain. Never edit eval cases or checks to
raise a score in the same lap that the score measures.

**Concept refresh** (only when asked): compare `docs/loop/concept.md` with what the app does and
what the journal shows. Ask the user the open questions one at a time. Change the concept only
with their answer.
