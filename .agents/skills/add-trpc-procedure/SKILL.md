---
name: add-trpc-procedure
description: Use when adding or changing an API between the frontend and the backend (a tRPC procedure or a call to llm-service).
---

1. Spec first: add the scenario with the `openspec-propose` skill.
2. Test: add a case to `backend/test/router.test.ts`, using its fake `db` and `fetch`.
3. Implement in `backend/src/router.ts`: validate input with zod, use `ctx.db` / `ctx.llm`.
   LLM calls go through `backend/src/llm.ts`, which also validates the response.
4. Frontend: take types from `frontend/utils/trpc.ts` (`RouterOutputs`), do not redeclare them.
5. Run `npm run verify`.
