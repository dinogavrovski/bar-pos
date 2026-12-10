# Architecture

```
 Order terminal / Manager dashboard / Printer station   (browsers)
                         │  HTTPS + WSS
                         ▼
                ┌──────────────────┐
                │  Caddy (TLS)     │   one domain, routes by path
                └──┬───────────┬───┘
         /*        │           │   /api/*, /ws
                   ▼           ▼
          ┌─────────────┐  ┌──────────────────────┐
          │ apps/web    │  │ apps/api             │
          │ Next.js     │  │ Fastify + Zod        │
          │ TanStack Q  │  │ REST + WebSocket hub │
          └─────────────┘  └──────────┬───────────┘
                                      ▼
                              ┌──────────────┐
                              │ PostgreSQL   │
                              └──────────────┘
   Docker Compose on one Hetzner VPS. Sentry in web and api.
   packages/shared: Zod schemas + types used by both apps.
```

## Data model

```mermaid
erDiagram
    venues ||--o{ users : "employs"
    venues ||--o{ items : "has on its menu"
    venues ||--o{ tabs : "has"
    venues ||--o{ shifts : "runs"
    tabs ||--o{ tab_items : "contains"
    items ||--o{ tab_items : "ordered as"
    tabs ||--o{ payments : "paid by"
    shifts ||--o{ payments : "takes"
    users ||--o{ tabs : "opens"
    users ||--o{ tab_items : "adds / voids"
    users ||--o{ payments : "takes"
    users ||--o{ shifts : "opens / closes"

    venues {
        int id PK
        text name
        timestamptz created_at
    }
    users {
        int id PK
        int venue_id FK
        text name
        text pin "4 digits, unique per venue"
        user_role role "admin | normal"
        timestamptz created_at
    }
    items {
        int id PK
        int venue_id FK
        text name
        text description "nullable"
        station_type station "bar | kitchen: which printer"
        int price "cents, > 0"
        timestamptz created_at
    }
    tabs {
        int id PK
        int venue_id FK
        int opened_by FK
        text name
        int people ">= 1"
        timestamptz opened_at
        timestamptz closed_at "null = open"
    }
    tab_items {
        int id PK
        int tab_id FK
        int item_id FK
        int person "null = shared, else >= 1"
        int price "cents snapshot, > 0"
        text note "null or not blank"
        timestamptz sent_at "null = not printed yet"
        timestamptz voided_at "null = not voided"
        int voided_by FK "set together with voided_at"
        int created_by FK
        timestamptz created_at
    }
    payments {
        int id PK
        int tab_id FK
        int shift_id FK "the drawer the money went into"
        payment_method method "cash | card"
        int amount "cents, > 0"
        int tip "cents, >= 0, 0 for cash"
        int created_by FK
        timestamptz created_at
    }
    shifts {
        int id PK
        int venue_id FK
        int opened_by FK
        timestamptz opened_at
        int starting_cash "cents, >= 0"
        timestamptz closed_at "one open shift per venue"
        int closed_by FK "set together with closed_at"
        int counted_cash "cents, set together with closed_at"
    }
```

**How to read it:** `||--o{` means "one to many": one venue has zero or more users. Every table belongs to a venue, directly or through a tab.

**What is derived, never stored:**

- A tab's **total**: the sum of `price` over its non-voided `tab_items`.
- **Paid**: the sum of its payments' `amount` equals the total (tips don't count).
- A shift's **expected cash**: `starting_cash` + its cash payments' `amount`. Over/short = `counted_cash` − expected.
- **Split checks**: `splitEvenly` / `splitByPerson` in `packages/shared`, computed from `tab_items` when printing.

## Decisions

- **Same origin behind Caddy** (`/` → web, `/api` + `/ws` → api). Why: no CORS setup, cookies are sent automatically, and the WebSocket connects to the same host.
- **Shared Zod schemas in `packages/shared`.** Why: one definition gives the frontend its types and lets the API validate incoming data at runtime. TypeScript types disappear at runtime, and anyone can send requests to the API.
- **Drizzle schema lives in `apps/api`, and `shared` never imports it.** Why: only the API talks to the database, and the database drivers are Node-only, so they would break the browser bundle.
- **Health checks: one for "process is up", one for "database reachable".** Why: these are different failures that need different responses.

## Learn when it comes up

- Renaming or dropping columns safely during a deploy (search "expand and contract migrations")
- Liveness vs readiness checks in detail
- Running migrations on deploy: one-off container vs on API startup (decide in the CD task)
- Image size: distroless or slimmer base images, `pnpm deploy` internals
- Indexes on foreign key columns (Postgres doesn't create them automatically); check with `EXPLAIN ANALYZE` in Phase 6
- Unique PINs once they're hashed in Phase 4 (a hash can't be compared for uniqueness the same way)
- Cleaning user input in the API with Zod (Phase 2): trim notes and turn empty or whitespace-only (incl. newlines/tabs) into `null` before they reach the DB. The DB check `tab_items_note_not_blank` only catches spaces, since `TRIM` doesn't strip `
` or `	`.
- Printing to a real thermal printer from a web app (ESC/POS, network printers, a local print agent)
- Splitting unit tests from integration tests (when the pure split functions arrive): name DB tests `*.int.test.ts` and use two Vitest projects, so unit tests run without Docker in milliseconds
