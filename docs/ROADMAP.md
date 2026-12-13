# Bar POS — Roadmap & Progress

## Current status

- **Phase:** 2 — Order terminal app (Phases 0 and 1 done)
- **Last done:** Monorepo scaffold, architecture sketch, CLAUDE.md moved to repo root, ESLint + Prettier + husky/lint-staged pre-commit hook, Postgres 18 in docker-compose + first Drizzle migration (`venues`), round 1 of the data model in Drizzle (users, items, tabs, tab_items with check/unique constraints, 13 constraint tests against real Postgres), `/api/health/live` + `/api/health/ready` and a server-rendered status page, multi-stage Dockerfiles (api 289 MB, web 356 MB) runnable with `pnpm stack:up`, GitHub Actions CI (checks + Postgres-backed tests + image builds), branch protection on `main`, modifiers as a `note` on tab_items, money round: `payments` table (cash/card, amount, card-only tip), shifts round: `shifts` table with a partial unique index (one open shift per venue) and `shiftId` on payments (39/39 green), `pnpm db:seed` (Bar Demo: 5 staff, 303 real menu items), all shared Zod request schemas (tab, items, payment, shifts, PIN login; 61 unit tests), `splitEvenly` in `packages/shared` (cents in/out, spare denars spread, leftover cents to person 1), `splitByPerson` (one check per person: own items + an even share of the shared items, voided items ignored, generic so checks keep item names; 94/94 shared tests green), Mermaid data-model diagram in `docs/architecture.md`, `tab_items_person_positive` check, Phase 2 slice 1: tab list + open a tab end to end (Fastify routes with Zod + rollback route tests, faked waiter login, Tailwind + shadcn terminal UI, first TanStack Query hooks; 52/52 api tests green), Phase 2 slice 2: a tab's screen (menu by category + search, tap to add per person, edit an unsent line's person/note, `items.category` migration 0006, my first optimistic update; 80/80 api, 108/108 shared green)
- **Next task:** Fuzzy menu search (Fuse.js + Macedonian transliteration, small PR), then Phase 2 slice 3: send the order (print only the unsent items).
- **Blockers:** none

---

## Phase 0 — Foundation & CI

_Goal: an empty app that is already tested, containerized and checked by CI on every PR._

- [x] Architecture sketch (add it to `docs/architecture.md`)
- [x] Monorepo: `apps/web`, `apps/api`, `packages/shared`; TypeScript strict everywhere
- [x] ESLint + Prettier + a pre-commit hook
- [x] Postgres in docker-compose for local dev; first Drizzle migration
- [x] `/health` endpoint on the API; web page that shows API status
- [x] Dockerfiles (multi-stage) for web and api
- [x] GitHub Actions CI: install → lint → typecheck → test → build images
- [x] Branch protection on `main`: PR required, CI must pass

**Questions to answer yourself:** Why do multi-stage builds give smaller images? What do CI caching keys depend on? Where do secrets live, and why never in the repo?

**Done when:** a PR can only merge into `main` with green CI, and `pnpm stack:up` runs the production images locally.

## Phase 1 — Domain & data model

_Goal: the hardest design problem, solved on paper first, then in code with tests._

- [x] Schema diagram in `docs/architecture.md` (generated from the Drizzle schema), explained by me
- [x] Drizzle schema + migrations + seed script (a realistic bar menu)
- [x] Constraint tests: every CHECK / UNIQUE / enum / foreign key rule has a Vitest test that tries to break it
- [x] Shared Zod schemas in `packages/shared`
- [x] Pure domain functions: split evenly, split by person
- [x] Unit tests for every split and rounding edge case

**Questions:** Splitting 1000 den three ways, where does the leftover denar go? Is a check derived from orders or stored separately? What happens to a split check when an item is voided?

**Done when:** you can explain the schema on a whiteboard and the domain tests cover the split edge cases.

## Phase 2 — Order terminal app

_How bars here work: the waiter takes the order at the table, then enters it on a shared terminal at the bar._

- [x] Tab list: each user sees their open tabs
- [x] Open a tab (name, number of people)
- [x] Search items by name, assign items to a person, add modifiers and notes
- [ ] Fuzzy menu search: Fuse.js + a Macedonian Cyrillic→Latin table, so "еспресоо", "espreso" and "Espresso" all match (`searchMenu` in `packages/shared`, test-first; tune Fuse's `threshold` with tests)
- [ ] Send the order: prints a ticket with only the not-yet-sent items
- [ ] Move an item to another person or another tab; merge two tabs (API actions, not separate pure functions)
- [ ] Add or remove a person on a tab (any waiter, one button); a person who still has items can't be removed
- [x] TanStack Query with optimistic updates and rollback on error
- [ ] Touch-first layout for a counter terminal, big touch targets

**Questions:** Which state belongs on the server and which only in the UI? What does an optimistic update do when the server rejects it?

## Phase 3 — Ticket printing & real-time

_No bar or kitchen display screens: the bartender gets a printed ticket as a backup to the spoken order._

- [ ] Print queue: "send order" creates print jobs, one per printer (bar / kitchen, by category); simulated printer screens for the portfolio version
- [ ] WebSocket push of print jobs to the printer station (instead of the printer polling)
- [ ] Several terminals in one venue stay in sync (tabs and items update live)
- [ ] Reconnect logic: resync missed events after a dropped connection
- [ ] Concurrency: two users editing the same tab

**Questions:** Why WebSockets instead of polling here? What's the source of truth, the event or the database? Optimistic locking vs last-write-wins, which fits a POS? What if the printer is offline when an order is sent?

## Phase 4 — Auth & roles

- [ ] Staff PIN login with a session per device
- [ ] Roles: admin (managers/owners) and normal (waiters/bartenders)
- [ ] API-side authorization (e.g. only a manager can void or give discounts)
- [ ] Audit log for voids, discounts and refunds
- [ ] Rate limiting on PIN attempts

**Questions:** Cookies vs tokens for a shared tablet? Why is hiding a button not security?

## Phase 5 — Payments & closing checks

- [ ] Partial payments, mixed cash and card, tips
- [ ] Split checks: print one check per person (`splitByPerson`), take each check's amount as a payment; 0 den checks are skipped when printing
- [ ] Close a check, reopen it (manager only), receipt view
- [ ] Integration tests for the full payment flow

**Questions:** Why integer cents? How do you make "pay" idempotent so a double tap doesn't charge twice?

## Phase 6 — Manager dashboard

- [ ] Shift open/close with cash count
- [ ] Reports: sales by hour, top items, sales per waiter, tips
- [ ] Charts (Recharts) and data tables (TanStack Table)
- [ ] Efficient SQL aggregations and indexes for the reports
- [ ] AI sales assistant: a manager asks in plain language ("what sold best last Friday evening?"); Claude answers using tool use over read-only report queries, never raw SQL from the model

**Questions:** Compute reports on the fly or pre-aggregate? Which indexes do your report queries need? (Use `EXPLAIN ANALYZE`.)

## Phase 7 — Deploy & production hardening

_Goal: the finished app live on a real server, deployed automatically. Do this when getting ready to apply for jobs/internships._

- [ ] Provision the VPS: SSH keys, firewall, Docker, Caddy with HTTPS on a domain
- [ ] CD: on merge to `main`, build, push images to a registry, deploy to the VPS (decide how migrations run)
- [ ] Sentry wired up in web and api
- [ ] Playwright E2E: open tab → order → print ticket → split → pay → report, run in CI
- [ ] Automated nightly DB backups, plus one practiced restore
- [ ] Load-test the WebSocket server (e.g. k6)
- [ ] Structured logs and a basic uptime check
- [ ] Seeded public demo with "Log in as waiter / admin" buttons; demo data resets nightly

**Questions:** How do you roll back a bad deploy? Where do production secrets live?

**Done when:** merging to `main` updates the live site with zero manual steps.

## Phase 8 — Polish & presentation

- [ ] README: screenshots, architecture diagram, how to run locally, decisions section
- [ ] 2-minute demo video
- [ ] CI badge, clean issues/PR history
- [ ] Stretch: offline mode (PWA that queues orders and syncs later)
- [ ] Stretch: Macedonian/English language switch

---

## Decisions

_One line each: date, decision, why._

- 2026-11-05: Separate Fastify API instead of Next.js API routes, to learn backend properly and to host the WebSocket server.
- 2026-11-05: Self-hosted VPS instead of Vercel, to learn real deployment.
- 2026-11-13: Integer identity IDs (not uuid): readable, small; access control belongs on the API, not in unguessable IDs.
- 2026-11-13: All timestamps `timestamptz`: store the exact moment, convert to Europe/Skopje only for display (DST-safe reports).
- 2026-11-13: Drizzle `casing: 'snake_case'`: camelCase in TS, snake_case in SQL.
- 2026-11-13: All API routes under `/api` prefix, so Caddy can route `/api/*` without rewriting paths.
- 2026-11-13: Status page is a server component (no client JS); TanStack Query waits for Phase 2.
- 2026-11-13: API bundled with tsup for production, so the raw-TS `packages/shared` gets compiled in; plain Node can't run .ts.
- 2026-11-13: Web uses Next `output: 'standalone'`: the image ships only server.js + traced deps.
- 2026-11-13: Containers run as the non-root `node` user; Docker healthchecks use liveness, not readiness.
- 2026-11-13: CI runs tests against a real Postgres service container and applies all migrations to a fresh DB, instead of mocking the database.
- 2026-11-13: Vitest; API split into `buildApp()` (testable with `app.inject`) and `index.ts` (starts the server).
- 2026-11-13: Deploy (VPS, CD, Sentry) moved to Phase 7, near job applications, so I don't pay for a server for months. CI building and `pnpm stack:up` running the production images keep the deploy risk low until then.
- 2026-11-14: Tab model instead of physical tables and areas: a tab is one group of guests from open to paid. Areas skipped, since bars here don't split service by area.
- 2026-11-14: One `items` table (the menu) with a `category`, instead of separate kitchen and bar item tables.
- 2026-11-14: Ordered items live in `tab_items`, one row per unit, with a price snapshot so later menu changes never alter old bills.
- 2026-11-14: A person is just a number on `tab_items` (no seat table).
- 2026-11-14: Printed tickets instead of bar/kitchen display screens, matching how bars here work. `sentAt` marks what's been printed, so only new items print.
- 2026-11-14: Food prints on a separate kitchen printer, drinks on the bar printer; an item's category decides which ticket it goes on.
- 2026-11-14: `sentAt` / `voidedAt` are nullable timestamps (empty = not yet), not booleans: they record when, and `voidedBy` records who.
- 2026-11-14: Business rules enforced in Postgres too (CHECK, UNIQUE, enums), not only in API code: void needs both when and who, PIN unique per venue, prices > 0, people >= 1.
- 2026-11-14: Schema split into one file per table under `src/db/schema/`, re-exported from `index.ts`.
- 2026-11-14: No `status` column on tabs: open means `closedAt IS NULL`, so the two can never disagree.
- 2026-11-15: Modifiers are a free-text `note` on `tab_items` (e.g. "no olives"), printed under the item on the ticket. Real need is food changes, not drink options; no extra-cost options yet. Structured modifiers (option lists, prices) can come later if a venue needs them.
- 2026-11-15: Constraint tests run against real Postgres, each test in a transaction that's always rolled back, and assert the constraint NAME, not just "it failed".
- 2026-11-16: Constraint tests live next to their table (`schema/shifts.ts` + `schema/shifts.test.ts`), one file per table, instead of one big file or a separate tests folder.
- 2026-11-15: No separate check table: the tab is the bill. Its total is derived from its non-voided `tab_items`, never stored.
- 2026-11-15: A payment is an amount on a tab (method, amount, tip, who, when). No link to which items it covered and no change/tendered tracking; cash + card on one tab is simply two payments.
- 2026-11-15: Tip is its own column, not part of `amount`, so sales and tips report separately. Only card tips are recorded (they're on the terminal total); cash tips never pass through the POS.
- 2026-11-15: A tab is paid when the sum of payment `amount`s equals the total exactly (API rule; tips don't count). Even splits use whole denars. (2026-12-08: the leftover denars are spread 1 each over the first people, not all given to the first person, so nobody pays more than 1 den above anyone else.)
- 2026-12-09: A tab total can have leftover cents (later discounts, e.g. 10% off 125 den = 112.50 den), so `splitEvenly` must handle any whole number of cents and never lose or invent one. The whole denars are spread as usual, and all leftover cents go to the first person, so everyone else pays a round number (1,000.50 ÷ 3 = 334.50 / 333 / 333).
- 2026-12-09: The card terminal is a separate device, not connected to the POS: the waiter types each amount into it by hand. So splitting a bill means printing one check per person; each check's amount is then taken as a normal payment.
- 2026-12-09: Split by person: each person pays their own items plus an even share (`splitEvenly`) of the items with no person. Voided items are ignored by the function itself. An item for a person beyond `people` is a bug (throw); a tab with no items splits into zeros. The split checks always add up to the tab total.
- 2026-12-10: Speed up without skipping the learning: new concepts I write with hints first; patterns I've already done by hand, Claude writes and I review and explain back. Steps are feature-sized PRs instead of one per schema.
- 2026-12-10: Scope trimmed: no split by item (in practice that is just setting `person` on an item); move item / merge tabs become Phase 2 API actions; no simulated card flow (the card terminal is a separate device); the paper design becomes a generated schema diagram.
- 2026-12-10: An AI sales assistant joins Phase 6 (Claude API tool use over fixed read-only report queries), so the project also shows LLM engineering.
- 2026-12-10: `splitByPerson` always returns one check per person, even a 0 den one, so `checks[i]` is always person i + 1; whether to print a 0 den check is a printing decision, so the printer skips them.
- 2026-12-10: Any waiter can add or remove a person on a tab (an everyday table action, no admin needed). Removing a person who still has items is refused by the API, so no item ever points at a person who doesn't exist.
- 2026-12-10: `tab_items.person` gets a DB check too (`tab_items_person_positive`: null or >= 1, migration 0005), found while drawing the schema diagram. `person <= tabs.people` crosses two tables, so it stays an API rule.
- 2026-12-10: Routes get the database from `app.db`, injected by `buildApp({ db })`, never by importing it. Route tests pass the `inRollback` transaction, so they roll back like the constraint tests.
- 2026-12-10: Request bodies are checked with the shared Zod schemas via `parseBody()` (manual `safeParse`, no Fastify Zod plugin). Every validation error is 400 `{ error, issues: [{ path, message }] }`, so the terminal shows the same messages the shared tests assert.
- 2026-12-10: The browser calls `/api/...` on the page's own origin and Next rewrites it to the API (`next.config.ts`), like Caddy will in production: no CORS, and Phase 4 cookies just work. The rewrite is fixed at build time, so the web Dockerfile sets `API_URL` before `next build`.
- 2026-12-13: Each tap on a menu item is saved at once (one POST per tap, quantity 1) and shown instantly by an optimistic update, instead of a local draft order sent with one button: nothing is lost if the tablet dies, and unsent items wait for "Send order" anyway.
- 2026-12-13: `items.category` is a real column (migration 0006, not blank), so the terminal shows category buttons; search runs over the whole menu in the browser and matches item OR category names.
- 2026-12-13: A line's person and note can be changed only while it's unsent (PATCH); once printed it's on paper, so changing it means void + re-add (Phase 4).
- 2026-12-13: Tab item errors: 404 = no such tab/line in your venue (also a non-number id: `parseId`), 409 = the state forbids it (closed tab, sent or voided line), 400 = the request is wrong (Zod, an item not on this venue's menu, person > people), always as `{ error, issues }`. All lines are checked before one multi-row INSERT, so an order is saved whole or not at all, with no transaction.
- 2026-12-13: Any waiter of the venue can open and add to any of its tabs (shared terminal); the tab list still shows each waiter their own.
- 2026-12-13: Optimistic lines get temporary ids from a module-level counter (-1, -2, …), never `-Date.now()`: two taps in the same millisecond got the same React key and left duplicate rows on screen (found by a 5-tap browser test).
- 2026-12-13: Menu search is fuzzy and runs in the browser with Fuse.js, not Elasticsearch: the menu is ~300 items already in memory, so a search server would add a service to run, RAM and a network trip per keystroke for nothing. Cyrillic↔Latin is our own 31-letter table (npm transliterators mostly get ќ, ѓ, ѕ, џ wrong). If a menu ever got huge, the next step is Postgres `pg_trgm`, still not a search server.
- 2026-12-10: UI kit: Tailwind v4 + shadcn/ui (base-nova style, Base UI primitives, the `cn` helper); the components live in `apps/web/components/ui` and are ours to edit. Next resolves the `.js` imports in `packages/shared` to `.ts` through a webpack `extensionAlias`.
- 2026-11-16: One shift at a time per venue (morning, evening), opened and closed by a person at the real time, not fixed clock times. Enforced by a partial unique index on `venue_id` WHERE `closed_at IS NULL`.
- 2026-11-16: A payment belongs to the shift it was taken in (`payments.shift_id`, required), not the shift the tab closed in: that is the drawer the cash is in. No payment without an open shift.
- 2026-11-16: Shifts store `startingCash` and `countedCash` (a person decides or counts them); expected cash (start + cash amounts) and over/short are derived. The evening shift's start is a snapshot, so a bank drop between shifts is fine.
- 2026-11-16: `pnpm db:seed` wipes and reseeds (TRUNCATE … RESTART IDENTITY CASCADE in one transaction), so dev and the Phase 7 demo always reset to the same state. It refuses non-local databases unless `--force` is passed.
- 2026-11-16: The demo menu is a real Skopje bar's public menu (303 items, prices as listed) under a made-up venue name, "Bar Demo". Food prints in the kitchen, everything else at the bar. Menu categories live only in the seed file for now; add-ons (extra fries, sauces) are left out.
- 2026-11-16: Zod 4 (not 3) in `packages/shared`: nothing used Zod yet, so upgrading was free.
- 2026-11-16: Zod schemas describe REQUESTS (what the user decides, e.g. `openTabInput = { name, people }`), not tables. The server adds `venueId`, `openedBy` and timestamps; unknown fields from the client are dropped. Zod is the friendly first check, the DB constraints stay as the last line (defence in depth).
- 2026-11-16: `packages/shared` has its own Vitest unit tests (no DB, no Docker); they assert the exact error message, since that is what the waiter sees.
- 2026-11-17: Order requests carry a quantity per line (`{ itemId, quantity, person?, note? }`); the API expands each line into one `tab_items` row per unit. No price in the request: the API takes it from the menu.
- 2026-11-17: Money in requests is integer cents; the terminal converts denars to cents once, where the waiter types. Zod checks what is always true (whole number, > 0, a sanity max); "not more than what is left to pay" needs the tab, so it is an API rule.
- 2026-11-17: Two-field rules (cash means tip 0) use `.refine()` on the whole object, with `path` pointing at the field to mark.
- 2026-11-28: A PIN is a string of exactly 4 digits (`/^\d{4}$/`), never a number, so leading zeros survive ("0420"). No trimming: a PIN pad only produces digits, so a space means something is wrong. The login request carries only the PIN; the venue comes from the device.
- 2026-11-14: Voids are kept and recorded (`voidedAt`, `voidedBy`), never deleted, so managers can spot void-after-cash theft.
- 2026-11-13: Claude writes tooling/config boilerplate; my hands-on learning goes into core logic (domain, real-time, auth, money).

## Things I faked

_Anything that works but I can't fully explain yet. Clear these weekly._

- Login: the terminal sends the chosen waiter's id in an `x-user-id` header and the API trusts it (`apps/api/src/current-user.ts`), so anyone can claim to be anyone. `GET /api/staff` lists every user for the "Who are you?" picker. Replaced by PIN login in Phase 4.

## Session log

_One line per session: date, machine, what got done._

- 2026-11-05: Roadmap and CLAUDE.md created.
- 2026-11-13: Monorepo scaffold reviewed, CLAUDE.md moved to root, ESLint 9 flat config + Prettier + husky/lint-staged set up. Docker Postgres on :5433, first migration (`venues`) applied. Health endpoints + status page, verified with DB up/down/restarted. Dockerfiles + compose `app` profile, graceful SIGTERM shutdown. Vitest + first API tests, CI workflow (green on GitHub after fixing a transient pnpm download failure with retries), branch protection on. Deploy moved to Phase 7; Phase 0 done.
- 2026-11-14: Data model round 1 designed (tab model, printed tickets instead of display screens) and implemented in Drizzle: users, items, tabs, tab_items with constraints, migration 0001. Constraints checked by hand in psql; automated tests next.
- 2026-11-15: First tests I wrote myself: 13 constraint tests (`constraints.test.ts`) on a rollback-per-test helper (`src/test/db.ts`). 16/16 green. Modifiers decided as a free-text `note` on `tab_items` (migration 0002, blank notes rejected), 19/19 green. Money round designed (the tab is the bill, payments are amounts, card-only tips) and `payments` implemented (migration 0003, 6 more tests, 25/25 green).
- 2026-11-16: Shifts round: `shifts` table (starting and counted cash, close-complete check), first partial unique index (one open shift per venue), `shift_id` on payments (migration 0004), 14 more tests written by me (39/39 green). Constraint tests split into one file per table, next to its schema file. Seed script: `pnpm db:seed` with the full menu (303 items) and 5 demo staff. Zod 4 + Vitest in `packages/shared`, first schema `openTabInput` with 10 tests I wrote.
- 2026-11-17: Shared schemas: `addItemsInput` (lines with quantity, notes trimmed and empty turned into no note) and `takePaymentInput` (cents, sanity limits, cash-tip rule with `.refine()`), 38/38 green in shared.
- 2026-11-28: pnpm was blocked on this machine (pnpm 12 tried to run a downloaded pnpm 9 .exe; Windows App Control refused it). Fixed by installing pnpm 9.15.0 through npm and putting the npm folder first in the user PATH. Shift schemas (open/close, cash in cents, 0 allowed, starting max 10,000 den) and PIN login schema with tests: all shared schemas done, 61/61 green.
- 2026-12-09: `splitEvenly` written test-first (TDD): everything in cents, spare denars spread 1 each over the first people (fairer than all to person 1), leftover cents from future discounts all to person 1, guards throw on bad input. Worst case 1.99 den gap, checked by a loop over every cent 0–20 den × 1–10 people. 77/77 green in shared.
- 2026-12-10: splitByPerson designed by me and written by Claude under the new rules (17 tests incl. 500 seeded random tabs; I explained the per-person checks, validation order and the `!` back). 94/94 green in shared. Working rules changed to "learn a pattern once, then delegate it", scope trimmed, AI sales assistant added to Phase 6. Next: Anthropic Academy courses (Claude Code in Action, Building with the Claude API).
- 2026-12-10: Mermaid data-model diagram in `docs/architecture.md`; drawing it found a missing DB check on `tab_items.person` (added, migration 0005, 41/41 api green). Explained the schema back: derived totals, voids kept to catch void-after-cash theft, payments point at the shift because it is the drawer, price snapshot on tab_items. Phase 1 done.
- 2026-12-13: Phase 2 slice 1 (tab list + open a tab). Claude: db injection, faked `x-user-id` login, `parseBody`, `/api/staff`, all 10 tabs route tests first (my request: tests before code), Tailwind + shadcn UI, Query provider, `/api` rewrite. Me: `GET`/`POST /api/tabs` (venue-scoped, one `tabSummary` column set) and my first TanStack Query hooks. The browser check caught a cache bug: `queryKey: ['tabs']` showed Ivo's list to Dino; fixed with the waiter id in the key. Explained prefix matching in `invalidateQueries` and `import type` back.
- 2026-12-13: Phase 2 slice 2 (tab screen). Planned in plan mode: save per tap, categories + search, edit unsent lines. Claude: category column, menu/tab-detail/PATCH routes, all POST tests first, the UI. Me: started `POST /api/tabs/:id/items` (Claude finished it; I explained all-or-nothing without a transaction, the safe `!`, and why we re-select after insert) and wrote my first optimistic update (`useAddItem`: cancel → snapshot → setQueryData → rollback → invalidate). The cancelQueries race explained by me. A 5-tap browser test found duplicate temporary ids (-Date.now()); fixed with a counter. Decided on Fuse.js for fuzzy search instead of Elasticsearch.
