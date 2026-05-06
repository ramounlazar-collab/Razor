# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This repo currently contains a single file: `test-brief.mjs`, a standalone Node.js script that smoke-tests the Anthropic Messages API. There is no `package.json`, no build system, and no dependencies — the script uses native `fetch` and runs directly on Node.

## Running

```bash
export ANTHROPIC_API_KEY=sk-...
node test-brief.mjs
```

The script exits non-zero if `ANTHROPIC_API_KEY` is not set. It runs three sequential tests and prints status for each:

1. **Basic call** — plain `messages` request with no tools.
2. **Web search tool** — uses the `web_search_20250305` server tool. May fail depending on the API key/plan; failure is reported but does not abort the script.
3. **JSON formatting** — asks the model for a raw JSON object and parses the substring between the first `{` and last `}`.

There is no test runner, no linter, and no way to run a "single test" other than commenting out the others.

## Architecture Notes

- All three tests share one helper: `call(body)` in `test-brief.mjs`, which POSTs to `https://api.anthropic.com/v1/messages` with the model and headers pre-filled and merges any extra body fields from the caller.
- Model ID and API version are hardcoded in `call()`:
  - `model: "claude-sonnet-4-6-20250514"`
  - `anthropic-version: "2025-04-14"`
  - When updating either, change them in that single location.
- The script uses top-level `await` (`.mjs` ESM) — keep the file extension `.mjs` and the `#!/usr/bin/env node` shebang.

## Conventions

- Console output uses emoji markers (🔵 for test start, ✅ for pass, ❌ for failure) — match this style if adding new tests so the output stays scannable.
- Errors from the API are surfaced via `data.error` and logged with `JSON.stringify(..., null, 2)` rather than thrown, so the script continues to the next test.
