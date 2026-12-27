<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Focused UI checks

For quick feedback on a UI edit, keep `pnpm dev` running in this checkout on
port 3847. Run the relevant Playwright case against it, for example
`node_modules/.bin/playwright test -c playwright.dev.config.ts -g 'both footers'`.
The first request may compile the route. This mode skips the mixed export and
Kōgo suite and does not validate production assets, offline behavior or export
URLs. Use `pnpm build && pnpm test:e2e` for final production verification.

## Local verification

Run `mise run verify` before pushing. See the README for prerequisites.
