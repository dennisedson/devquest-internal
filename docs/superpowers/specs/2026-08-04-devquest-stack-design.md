# DevQuest Standalone — Technology Stack Design

Status: approved (pending final spec review)
Scope: whole standalone product (per `product/BRIEF.md`) — backend, storage,
connectors, identity, and the surfaces (web portal, Slack bot). Not the
original Notion-only prototype (`src/`, `installer/`), though its
persona/ranking/insights logic is a candidate for reuse, not a rewrite
mandate.

## Context

`product/BRIEF.md` commits to "Option 2": permission-aware internal
engineering onboarding for enterprises. It already sketches a target
architecture (Postgres + vector, connector layer, persona/ranking engine,
web portal + Slack bot, SSO/SCIM). This spec picks concrete technology to
build that architecture — the architecture shape itself is not up for
debate here, only the implementation choices under it.

Builder context: solo now, hiring/team later. No hosting/vendor lock-in
preference — the brief's own Phase 2 requirement (VPC/self-host, BYO-LLM)
means whatever's picked now needs to survive a later move without a
rewrite.

Earlier project guidance said "never propose removing the per-workspace
worker; data lives in Notion where possible." That guidance is superseded
by this design: `product/BRIEF.md` already treats Notion as one connector
among several, and this spec formalizes that. The corresponding memory
entry should be updated to reflect this.

## Decision: Approach A — portable TypeScript stack

Two other approaches were considered and rejected:

- **Python core + TS surfaces**: more mature RAG/connector tooling in
  Python, but requires two runtimes solo and throws away the existing,
  already-validated TypeScript persona/ranking engine (`src/persona.ts`,
  `docs-parser.ts`, `query-docs.ts`, `insights.ts`) for ecosystem
  convenience that may not be needed.
- **Stay Cloudflare-centric** (Workers/D1/Durable Objects/Queues): keeps
  existing team familiarity from the Notion prototype, but directly
  conflicts with the brief's Phase 2 requirement — Workers cannot run
  inside a customer's VPC, and CPU-time limits fit poorly with long
  connector sync jobs.

**Approach A** — one language (TypeScript/Node) and one database
(Postgres) end to end, with enterprise-critical pieces bought rather than
built — best serves: the non-negotiable permission-aware ingestion
requirement (single system for content + ACLs, not synced across two
stores), genuine host portability (Phase 0 managed hosting → Phase 2 VPC
without a re-platform), and solo velocity (reuse of validated code,
fewer moving parts).

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Connectors (TS)                                             │
│  Confluence/Notion · GitHub · llms.txt/OpenAPI  (Phase 0: 2–3)│
│  — pull content + per-user ACLs, incremental sync            │
└───────────────────────────┬───────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Postgres + pgvector  (single DB — content, embeddings, ACLs) │
│  Row-level security enforces "who can see what" at query time │
└───────────────┬─────────────────────────────┬─────────────────┘
                 ▼                             ▼
   ┌─────────────────────────┐   ┌─────────────────────────────┐
   │ Persona/ranking/path     │   │ pg-boss job queue            │
   │ engine (ported from      │   │ (connector sync, no Redis)   │
   │ src/persona.ts etc.)     │   └─────────────────────────────┘
   │ Claude (generation) +    │
   │ Voyage AI (embeddings)   │
   └────────────┬─────────────┘
                 ▼
   ┌─────────────────────────────────────────┐
   │ API layer (Node/TS)                       │
   └──────┬───────────────────┬────────────────┘
          ▼                   ▼
   Web portal (Next.js)   Slack bot (Bolt SDK)
          │                   │
          └─────────┬─────────┘
                     ▼
     WorkOS AuthKit (email/magic-link + optional SSO/SAML/OIDC,
                      SCIM, RBAC)

Deploy: containers → managed host now (Fly.io/Render/Railway),
same containers → customer VPC later. No re-platform between phases.
```

## Components

- **Connectors** — one module per source (Confluence/Notion, GitHub,
  third-party docs via llms.txt/OpenAPI), each implementing a shared
  `sync(tenantId) → { documents, aclEntries }` interface. Adding a new
  source means writing one new connector, not touching the rest of the
  system. Runs as pg-boss jobs (initial full sync + incremental, tracked
  by cursor/timestamp per connector).

- **Knowledge base (Postgres + pgvector)** — `documents`, `embeddings`,
  `acl_entries` (source, resource, principal), `tenants` tables. Row-level
  security joins a query's requesting user against `acl_entries` so a
  document is unreadable via SQL if the user lacks access — not filtered
  in application code after the fact. This is the highest-stakes
  component given the brief's "get this wrong once and you're out of
  every deal" framing.

- **Persona/role engine** — seeded from WorkOS-provided IdP attributes
  (role, team) when SSO is configured, or captured directly in the short
  onboarding conversation when it isn't (see Phase 0 auth below). Ports
  the existing `src/persona.ts` logic.

- **Ranking + path builder** — deterministic first pass (existing,
  already unit-tested logic) + Claude re-rank into a sequenced path.

- **First-success / milestone tracking** — GitHub webhook (PR
  merged/build passed) timestamps ramp milestones.

- **Ramp analytics / content-gap engine** — aggregates milestone + path
  data to cohort/team level only (never individual keystroke-level) for
  DevEx dashboards. Ports the existing `insights.ts` logic.

- **Surfaces** — Next.js web portal and Slack bot (Bolt SDK), both thin
  clients over the same API layer; no logic duplicated between them. The
  web portal's actual screens (progress view, admin/path-template editor,
  DevEx dashboard) are new — there is no existing product frontend to
  build on (the current `installer/app/page.tsx` is a single plain
  Notion-OAuth page, not a product UI) — and are **out of scope for this
  spec**; UI/UX design is pinned for a follow-up design pass. Test
  tooling for the frontend is decided now regardless (see Testing).

- **Identity (WorkOS AuthKit)** — email/magic-link sign-in always
  available; SSO/SAML/OIDC layered on when an org configures it; SCIM
  provisioning; RBAC roles (engineer/team-lead/DevEx-admin/org-admin).
  Bought, not built.

## Data flow

**Ingestion (async, via pg-boss jobs):** `Connector.sync()` pulls
documents + per-resource ACLs from the source → writes to Postgres
(`documents`, `acl_entries`) → a follow-up job embeds new/changed content
via Voyage → writes to `embeddings`. Incremental via per-connector
cursor/timestamp.

**Onboarding a new hire:** WorkOS sign-in (magic-link or SSO) → role/team
seeds the persona (from IdP if available, else asked in the onboarding
conversation) → ranking + path builder queries the KB with
ACL-filtered-by-construction results → Claude re-ranks deterministic
candidates into a sequenced path → served to web portal / Slack.

**Milestone tracking:** GitHub webhook → API layer timestamps the
milestone against the user's path → feeds analytics.

**Analytics:** scheduled job aggregates milestones + path completion to
cohort/team-level DevEx dashboards.

## Phase 0 auth decision

The brief lists SSO (OIDC) as required even at Phase 0. This spec
loosens that: sign-in is always available via WorkOS magic-link;
SSO/SAML/OIDC is layered on only when a design-partner org has it
configured. Role/team data comes from the IdP when SSO is present, or is
captured directly in the onboarding conversation when it isn't. This
removes "the design partner must already have SSO set up" as a blocker
to landing the first partner.

## Error handling

- **Source outage during sync**: connector job fails, pg-boss retries
  with backoff; last-known-good content stays queryable.
- **ACL sync failure**: fail closed. A document whose current ACLs can't
  be confirmed is excluded from results until the next successful sync —
  never shown by default.
- **Partial/first-time ingestion**: path builder works with whatever is
  indexed so far and flags "still indexing" rather than blocking
  onboarding.
- **WorkOS/IdP unreachable**: sign-in degrades to magic-link.
- **LLM provider outage** (Claude or Voyage): the deterministic ranking
  pass has no LLM dependency and still produces a usable path; the LLM
  re-rank is a quality enhancement, not an availability dependency.

## Testing

- **Persona/ranking/path logic**: migrate the existing ad-hoc scripts
  (`_dev/scripts/test-parser.ts`, `test-scoring.ts`) to Vitest; keep and
  extend current coverage (e.g. the persona-contrast ranking test).
- **ACL enforcement**: dedicated integration tests — seed a tenant with
  documents at varying permission levels, assert every query path (web,
  Slack, API) returns exactly the ACL-correct set for a given user. Any
  failure here blocks release; this is the brief's top-listed risk.
- **Connectors**: fixture-based contract tests per connector (recorded
  sample responses), no live third-party API calls in CI.
- **Auth flows**: both the magic-link and SSO sign-in paths, plus the
  persona-seeding fallback when no IdP role/team data is available.
- **Milestone/analytics**: verify milestone timestamps trigger correctly
  off webhook events, and that analytics queries aggregate to
  cohort/team level only (a test that fails if individual-level data
  leaks into a dashboard query).
- **Frontend** (tooling decided now; UI design itself is a follow-up):
  Vitest + React Testing Library for component tests (same runner as the
  backend), Playwright for E2E flows (sign-in, path view, admin panel).
  This replaces the manual `_dev/TEST-CHECKLIST.md` / `E2E-TEST.md`
  walkthroughs with automated, CI-runnable checks as the new UI lands.

## Current test suite (baseline, for context)

As of this spec: `test:parser` and `test:scoring` are two standalone
TypeScript scripts (no framework, no CI) covering the docs parser and
persona-contrast ranking — real coverage of the core engine's most
demo-critical behavior, but narrow. No CI exists (`.github/workflows` is
absent). E2E testing is entirely manual via checklist documents. Nothing
exists yet for the new surface area (connectors, ACL enforcement, auth
flows, milestone tracking) because that code doesn't exist yet.

## Development workflow & CI/CD

- **Test framework**: migrate the two existing ad-hoc scripts to Vitest
  as part of the rebuild; don't lose existing coverage.
- **Branching**: trunk-based — short-lived feature branches off `main`,
  PR required even solo (keeps a review trail, and is already the right
  shape for when a teammate joins). `main` is protected: no direct
  pushes, PR + green CI required to merge.
- **Pre-commit** (local, fast): lint + typecheck only (`tsc --noEmit`)
  via a git hook — cheap enough to never skip.
- **CI on every PR** (GitHub Actions, since origin is already on
  GitHub): full automated suite — unit tests, connector contract tests,
  frontend component tests, and the ACL integration suite. Any ACL test
  failure blocks merge, full stop.
- **Pre-deploy to prod**: merge to `main` auto-deploys to staging;
  promotion to prod is a manual/tagged step gated on the same CI suite
  plus a post-deploy smoke test against staging (auth flow + one ACL
  check + one connector sync) before promoting.

## Open items (deferred, not blocking this spec)

- Web portal UI/UX design (screens, layout, visual design) — user will
  bring design thoughts in a follow-up pass; visual companion offered
  and declined for now.
- Whether/how to port `src/persona.ts` etc. verbatim vs. adapt during
  implementation — left to the implementation plan.
