# Development Rules

## Git history

Before modifying existing functionality:

- Inspect relevant Git history.
- Do not assume the current implementation contains all required features.
- Check previous commits when modifying existing components.
- Preserve existing functionality unless explicitly asked to remove it.

## Important historical commits

### cf317059feacc4e695709dc0c2c168fe3a5a9154

This commit introduced important mobile reciter-selector improvements.

Before modifying the reciter selector, inspect:

git show cf317059feacc4e695709dc0c2c168fe3a5a9154

Preserve its functional requirements unless explicitly instructed otherwise.

## Persistent assistant context

Before substantial work on this repository:

- Read `docs/assistant-memory.md` for maintainable technical context, established workflow rules and project decisions. The assistant may update that file when verified durable knowledge changes.
- Read `docs/user-requested-memory.md` for information the user explicitly asked to preserve. Only add entries there on an explicit save request; never infer entries.
- This repository is public. Do not write secrets, credentials or private information to either memory file. In particular, user-requested memory entries must be safe for public disclosure.

