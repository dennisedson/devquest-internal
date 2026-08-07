# GitHub Connector Spike — Design

Status: approved
Scope: a minimal, real, end-to-end proof that the platform's ACL model
(built in the foundation plan) works against actually-synced content from
a real source, surfaced through a local CLI. Not a production connector,
not a UI, not the persona/ranking engine.

## Context

The platform foundation (Postgres + pgvector, row-level security,
pg-boss, WorkOS client skeleton, containerized entrypoint, CI) is built
and merged. `product/BRIEF.md` calls the next move "spike the hard part
early: a permission-aware connector for one tenant — prove the
ACL-at-query-time model before anything else." Nothing has synced real
data into the schema yet; the RLS tests so far all use hand-inserted
fixtures. The user also wants something tangible to interact with soon,
rather than another backend-only task with no visible output.

This spike answers one question: does the permission model actually work
when real content flows through it, end to end, and can you see it work?
It deliberately does not build the eventual real versions of several
pieces — those are enumerated below so they aren't lost.

## Decision

A local CLI backed by:
- **Connector:** GitHub, public repos, unauthenticated REST API (README +
  `docs/**.md`). Chosen over llms.txt (too simple to exercise ACLs
  meaningfully) and Confluence/Notion (OAuth setup is slower to
  "tangible" and not needed to prove the point).
- **Search:** Postgres full-text search (`tsvector` + GIN index) over
  synced content. Chosen over semantic/embeddings search — proves the
  ACL enforcement point without a new external dependency (Voyage AI)
  this spike doesn't need.
- **ACL source:** a hand-authored YAML fixture (`teams: {name: [users]}`,
  `grants: [{repo, path, team}]`), resolved against synced docs by path
  at sync time. Chosen over real GitHub team-permission sync — proves the
  enforcement mechanism without also solving the separate, harder problem
  of mapping GitHub's repo-level permissions to path-level ACLs.
- **Tenant/user:** one fixed "demo" tenant created once by a setup step;
  the CLI takes `--user <id>` directly and trusts it (no real
  authentication). Chosen over wiring real WorkOS sessions — multi-tenant
  isolation was already exhaustively proven in the foundation's RLS
  tests; this spike's job is proving the *connector-to-query* path works,
  not re-proving tenant isolation.

**Naming note:** the root `package.json` already declares a `devquest`
bin for the old Notion-prototype installer (`scripts/devquest-setup.mjs`).
To avoid any collision, this spike's CLI is invoked as `npm run cli --
<command>` from within `platform/` (a new `platform/package.json` script
wrapping `tsx src/cli.ts`), not as a global `devquest` binary. The
diagrams and command examples below use `devquest <command>` as
shorthand for readability only — read it as `npm run cli -- <command>`.

## Architecture

```
devquest sync --repo owner/name --acl acl-fixture.yaml
   │
   ├─ GitHub REST API (public, unauthenticated) — fetch README + docs/**.md
   ├─ withServiceRole → INSERT/UPSERT into documents (existing schema)
   └─ ACL fixture (YAML) → withServiceRole → INSERT into acl_entries

devquest query --user <id> "<search terms>"
   │
   └─ withUserContext(tenantId, userId) → Postgres full-text search
      over documents.content → RLS filters results by the querying
      user's ACL entries before they ever leave the database
```

`sync` is a service-role write path (bypasses RLS, same pattern every
future connector will use). `query` is a user-context read path
(RLS-enforced, same `withUserContext` helper every future surface — web
portal, Slack bot — will reuse). No new architecture; this is the first
real exercise of the pattern the foundation already built.

## Components

- **GitHub fetcher** (`platform/src/connectors/github.ts`) — hits the
  public Contents API for a given `owner/repo`, pulls root `README.md`
  and everything under `docs/` (configurable path prefix), no token
  required for public repos.
- **Sync command** (`devquest sync --repo <owner/name> --acl <path>`) —
  writes fetched docs into `documents` via `withServiceRole`, upserts on
  the existing `(tenant_id, source, external_id)` uniqueness constraint,
  then loads the ACL fixture and writes `acl_entries` rows.
- **ACL fixture loader** — parses the YAML, resolves `grants[].path`
  (a glob) against synced docs' paths, writes one `acl_entries` row per
  (user, matched document).
- **Query command** (`devquest query --user <id> "<terms>"`) —
  `withUserContext` + `plainto_tsquery`/`ts_rank` search against a new
  generated `tsvector` column on `documents`, prints ranked, ACL-filtered
  results.
- **Setup command** (`devquest setup-demo-tenant`) — one-time, creates
  the fixed demo tenant row via `withServiceRole`, idempotent.

## Data flow

1. `devquest setup-demo-tenant` — once, creates the demo tenant.
2. `devquest sync --repo owner/name --acl acl-fixture.yaml` — fetches
   docs, upserts into `documents`, resolves and inserts `acl_entries`.
   Re-runnable; re-syncing updates existing rows rather than duplicating.
3. `devquest query --user alice "how do I deploy?"` — full-text search
   under `alice`'s RLS context; only docs `alice` has an ACL entry for
   come back, ranked by `ts_rank`.
4. `devquest query --user bob "how do I deploy?"` — same query, different
   (or empty) results, depending on `bob`'s ACL entries — this contrast
   is the actual demo.

## Error handling

- **Sync, single-file fetch error:** skip and log, don't fail the whole
  sync (partial content is fine for a spike; a systemic failure isn't).
- **Sync, repo-not-found or rate-limited:** fail loudly, exit non-zero,
  clear error message (no silent partial state).
- **ACL fixture, grant references an unknown team:** fail fast at load
  time, before any writes — catches config typos early rather than
  silently granting nothing.
- **ACL fixture, grant's path glob matches zero synced docs:** warn (not
  fail) — likely a path typo, but shouldn't block an otherwise-valid
  sync.

## Testing

- **GitHub fetcher:** fixture-based contract test against a recorded
  sample API response — no live GitHub API calls in CI, same pattern the
  foundation plan already established for future connectors.
- **ACL fixture loader:** unit tests for the YAML parsing and glob
  resolution, including the unknown-team and zero-match error paths.
- **End-to-end (the actual point):** a real integration test that syncs
  a small fixture repo (or recorded fixture data) with a small ACL
  fixture, then asserts `query --user alice` and `query --user bob`
  return different, correct result sets — proving the connector-to-query
  path is genuinely ACL-enforced, not just that each piece works in
  isolation.

## Simplifications in this spike, and what "real" requires later

Each row below is a real future task, not a "someday maybe" — carried
forward explicitly so it isn't re-discovered as a new finding later.

| This spike | The eventual real version |
|---|---|
| Keyword/full-text search | Semantic search via Voyage AI embeddings + vector similarity — and when that lands, it has to account for the pgvector/RLS interaction already flagged from the foundation review (ANN indexes retrieve top-k *then* RLS filters, so a low-privilege user can silently get fewer than k results, or zero) |
| ACL fixture: static YAML you hand-author | Real GitHub team/collaborator permission sync — non-trivial on its own, since GitHub's permission model is repo-wide, not path-level, so even with real API access there's still a mapping decision about how repo-level permissions become path-level ACLs |
| CLI takes `--user <id>` directly, trusted | Real WorkOS-authenticated sessions mapped to `(tenantId, userId)` — and per the foundation review, that mapping itself has an open gap (GUC-based context tampering isn't closed yet, just documented) |
| One fixed demo tenant, created once by hand | Real tenant onboarding — no `users`/identity-mapping table exists yet either (also a flagged foundation gap) |
| Public repo, unauthenticated, full re-fetch every sync | Private repos (needs a GitHub App or OAuth token), incremental sync (only changed files), broader path coverage, real rate-limit handling |
| Full-text relevance ranking | The actual persona/ranking engine (ported from the Notion prototype) + Claude re-rank on top of the deterministic pass |

## Out of scope for this spike

- Any UI (web portal, Slack bot) — CLI only.
- Multi-repo or multi-source sync in one run.
- Incremental/scheduled sync (pg-boss queue exists but isn't used here —
  `sync` is a synchronous, on-demand CLI command for this spike).
- Real authentication of any kind.
