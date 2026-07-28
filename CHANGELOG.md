# Changelog

Agent-facing log of significant decisions and changes. Each entry explains
**why** a change was made — the diff shows what; this shows the reasoning.

---

## 2026-07-24

### Repo cleanup: internal files moved to `_dev/`
- `VIDEO-SCRIPT*.md`, `DEMO-SCRIPT.docx`, `INTERVIEW-NOTES.md` — production/content files with no public value
- `E2E-TEST.md`, `TEST-CHECKLIST.md` — internal QA checklists
- `roadmap.md` — internal planning
- `simulate/` — CLI testing harness (DEVQUEST-SIM.md, LOCAL-TESTING.md, smoke.sh)
- `test/` — parser fixtures (llms.txt, company-config-test.md)
- `scripts/test-parser.ts`, `scripts/test-scoring.ts` — local scoring/ranking tests

`_dev/` is gitignored so it stays local for coding agents without appearing in the public repo. `scripts/devquest-setup.mjs` stays tracked — it is the `bin` entry point for `npx github:dennisedson/devquest`.

`package.json` test scripts updated to reflect new paths (`_dev/scripts/`).

### CHANGELOG.md added
Agent-facing change log so coding agents have decision context without
relying solely on git history or memory files.

---

## 2026-07-23

### TRY-IT.md: added verbose inline comments
Every non-obvious construct in the sync and tool code blocks now has a comment
explaining the why — `managed` vs `external`, `replace` vs `incremental`,
how `primaryKeyProperty` drives upserts, what `hasMore`/`nextState` does to
the pagination loop, what `hints` signals to the agent, etc.
Goal: the file serves as a standalone learning resource for developers who
haven't read `src/index.ts`.

---

## Earlier (reconstructed from git history)

### v8 — `First Seen` persistence + `whats_new` on returning developer greeting
`seen` map persists across sync cycles so `First Seen` dates don't reset daily.
`find_persona` now returns docs added since the developer's last visit, ranked
by persona relevance. Motivation: give returning developers a reason to come
back and a sense of progress.

### v7 — Persona-aware starter code in guide pages
`get_starter_code` and `create_guide_page` embed a language/goal-specific
install command and runnable snippet in the guide page's "Start Coding" section.
`starterCodeFor()` in `starter-code.ts` handles curated languages; uncurated
languages get an HTTP flow with a translation note.

### v6 — `verify_first_call` + time-to-first-success milestone
Stamps a `First Success` date on the persona when the developer pastes a page
URL they created via the API. Returns hours-to-success for DevRel metrics.
Motivation: time-to-first-success is the key activation metric; logging it
lets the insights digest track it.

### v5 — DevRel Insights digest (weekly sync)
`insights_digest` sync aggregates persona + guide progress data into a
"DevQuest Insights" database weekly. Deterministic aggregation — no LLM in
the numbers. Motivation: DevRel teams lack engagement data on developer
onboarding; this makes it observable without any instrumentation on the
developer's side.

### v4 — Pluggable doc sources
`add_doc_source` tool registers external llms.txt / OpenAPI / sitemap / markdown
sources. `docs_index` sync picks them up alongside Notion's own docs.
`KNOWN_DOC_SOURCES` maps common services (Stripe, HubSpot, Vercel…) to their
llms.txt URLs so `read_company_context` can auto-detect and suggest them.

### v3 — Company + team context
`read_company_context` reads a "DevQuest Company Config" page to pre-populate
language, framework, and focus defaults. Team sub-pages override per team.
`read_team_context` finds team pages anywhere in the workspace. Motivation:
cold-start for every developer is expensive; company context lets the agent
skip basic discovery questions.

### v2 — Living guide page
`create_guide_page`, `read_guide_page`, `update_guide_page` — a persistent
Notion page with persona callout, reading path as checkable to-dos, suggested
first project, progressive sections (Going Deeper / Advanced Patterns), and a
session log. Level-up triggers when ≥70% of to-dos are checked.

### v1 — Core persona + docs ranking
`setup_devquest`, `update_persona`, `find_persona`, `query_docs` — the minimum
viable loop: learn who the developer is, rank the knowledge base against their
persona, return relevant docs. `docs_index` sync populates the KB from
Notion's llms.txt daily.
