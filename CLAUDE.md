## Context7 usage rule
Use the Context7 MCP only when at least one of these is true:
- The task uses a library/framework that is new or changes often (e.g. Next.js, Supabase, Expo, new SDKs).
- Code fails with "not found", "deprecated", or version/API mismatch errors.
- Setting up, installing, or upgrading a library version.
Otherwise do NOT call Context7 (plain logic, UI tweaks, own-code bugs, basic JS/Python).
Fetch only the specific topic needed, not whole docs. Say "Using Context7 for <library>" when you call it.
