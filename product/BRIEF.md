# DevQuest (standalone) — Product Brief

Working doc, v1. **Core bet: Option 2 — internal engineering onboarding for
enterprises.** Honest working doc, not a pitch deck.

---

## One-liner

**Ramp new engineers to your *entire* stack in days, not months.** DevQuest
aggregates a company's scattered knowledge — internal wikis, repos, service
catalogs, *and* the third-party docs their stack depends on — and gives each new
hire a personalized, role-aware path to their first meaningful commit, with
analytics for the DevEx team on where ramp actually breaks.

Not enterprise search (that answers questions). A **guided ramp** that drives a
new engineer to productivity.

---

## The problem

New-engineer ramp is a universal, expensive, unmeasured mess:
- Knowledge is scattered across Confluence, Notion, GitHub READMEs, Google Docs,
  Slack tribal knowledge, service catalogs, **and** third-party docs (their
  cloud, their frameworks, their internal APIs).
- Every new hire reconstructs the same map by hand — pinging teammates, guessing
  which of 400 pages matter for *their* role and team.
- Eng leaders track **ramp time / time-to-first-PR** and hate it, but have no
  lever to move it beyond "assign a buddy."

Ramp time is **CFO-legible**: a $200K engineer ramping two weeks faster is real,
recurring money. That's what makes this a painkiller, not a vitamin — and why
the budget is DevEx/platform-engineering (large and growing), not DevRel (thin).

---

## Why now
- Companies finally have machine-readable knowledge surfaces (llms.txt, OpenAPI,
  service catalogs, structured wikis) to aggregate.
- LLMs make persona inference + conversational delivery cheap.
- The DevEx / internal-developer-platform budget is exploding (Backstage, Cortex,
  Port adoption) — buyers are primed to spend on developer productivity.
- Enterprise search (Glean) taught buyers that "AI over all our knowledge" is
  possible — but it stops at *answers*, leaving *guided onboarding* open.

---

## Product

A layer the company points at their stack:

1. **Aggregate** — connect internal + third-party sources into one
   **permission-aware** knowledge base (respecting each source's ACLs — see
   Enterprise §).
2. **Know the hire** — pull role/team from SSO/HRIS (Backend Eng, Payments team)
   → the persona is seeded, not guessed. Refine through a short conversation.
3. **Guide** — a sequenced, role-and-team-aware path across the *whole* stack
   that ends in a first meaningful contribution, with progress tracking.
4. **Verify first success** — confirm the first real PR / build / deploy and
   time-stamp ramp milestones.
5. **Report** — DevEx dashboards: ramp time by role/team/cohort, where new hires
   stall, which docs are recommended-but-never-completed (content gaps to fix).

Surfaces: web portal, **Slack bot** (where engineers already are), later an IDE
extension. Aggregation + role-awareness + guided path is the product; the rest
is plumbing.

---

## ICP & buyer
- **ICP:** 200–5,000-person eng orgs hiring enough engineers that ramp is a
  budgeted pain, with knowledge sprawl across ≥3 systems. (Not 10-person
  startups — no sprawl yet; not FAANG — they build it.)
- **Buyer / champion:** Head of Developer Experience / Platform Engineering /
  VP Eng — measured on developer productivity and ramp.
- **User:** the new-hire engineer. **Beneficiary #2:** team leads (less
  hand-holding) and the docs/DevEx owners (the content-gap data).

Buyer pain (ramp cost, no visibility) and user pain (scattered, impersonal
onboarding) are solved by the same product.

---

## Wedge & GTM
- **Marketing wedge (Option 1 as a funnel, not the business):** free public
  "adaptive onboarding for [popular API]" demos → audience + proof-of-tech +
  inbound from DevEx leads who think "I want this for *our* stack." Also feeds
  the content series.
- **Land:** one team's onboarding (e.g. the platform team) as a design partner.
- **Expand:** org-wide, more roles/teams, more connectors.
- **Sell on ROI:** "we cut time-to-first-PR from N weeks to M." Instrument it
  from day one so the number is real.

---

## Competition & differentiation
- **Glean** — enterprise AI search across company tools. Adjacent and
  well-funded. **They answer questions; we build a guided ramp path.** Different
  job; they could add onboarding, so we must own the *journey + role-awareness*,
  not general search.
- **Backstage / Cortex / Port** — internal developer portals: service catalogs,
  scorecards, TechDocs. **Catalogs, not personalized ramp.** Potential
  *integration partners* (we consume their catalog; we're the guided layer on
  top), not head-to-head.
- **Onboarding/LMS tools** — generic HR onboarding, not engineering-stack-aware.
- **Our defensible core:** permission-aware aggregation across a company's
  *specific* heterogeneous stack + a role/team-aware guided path + ramp
  analytics. Wired into their internal knowledge = high switching cost.

> ⚠️ Re-check Glean/Backstage/Cortex positioning before every pitch — the wedge
> must stay *guided ramp + role-awareness*, or we collapse into "search."

---

## Enterprise-grade requirements (this is the moat AND the cost)

Selling internal-knowledge tooling to eng orgs means these aren't optional.
Grouped by when they're required (see Phased Build).

**1. Permission-aware ingestion — THE hard, non-negotiable one.**
The onboarding path and any answer must respect each source's access controls.
If an engineer can't see a Confluence space or a private repo, DevQuest must
never surface its content to them. This means syncing and enforcing source ACLs
per user at query time — the single hardest engineering problem here, and
Glean's whole moat. **Get this wrong once and you're out of every deal.** Day
one.

**2. Identity & access.**
- SSO: SAML 2.0 + OIDC. SCIM for provisioning/deprovisioning.
- RBAC: engineer / team-lead / DevEx-admin / org-admin roles.
- Role & team mapping from IdP/HRIS → seeds the persona (this hire's role/team
  drives their path).

**3. Security & compliance.**
- **SOC 2 Type II** (table stakes to sell to eng orgs; start Type I early).
- Encryption in transit + at rest; secrets management.
- **"We don't train on your data"** guarantee, in writing (DPA).
- GDPR/CCPA, data-processing agreement, PII handling, retention + deletion
  (right-to-be-forgotten).
- Pen test + a ready security questionnaire (you *will* get one).

**4. Deployment & data-isolation models (tiered by customer size).**
- Multi-tenant SaaS with strict tenant isolation (default).
- Single-tenant / dedicated instance (mid-market).
- **VPC / self-hosted** and **BYO-LLM / private model endpoint** (enterprise —
  some won't let data touch a third-party model). BYOK encryption (top tier).

**5. Connectors (the integration surface *is* the product).**
- Priority: Confluence, Notion, Google Drive/Docs, GitHub/GitLab (READMEs +
  `/docs`), plus third-party docs via llms.txt/OpenAPI/sitemap.
- Later: Slack (tribal knowledge — messy, high value), Backstage/service
  catalogs, internal wikis.
- Requirements: incremental sync, freshness, **source attribution** (every
  recommendation cites where it came from), and ACL sync (see §1).

**6. Admin & governance.**
- Audit logs (who accessed what).
- Path templates per role/team, editable by team leads; content owners.
- Usage + content-gap dashboards for DevEx.

**7. Privacy & culture (don't skip — it kills trust and deals).**
- Ramp analytics are **aggregate DevEx insight**, not manager surveillance of
  individuals. The engineer owns their own progress view; managers see
  cohort/team trends, not keystroke-level tracking. Design and *say* this
  explicitly — "not a spy tool" is a selling point.

**8. Reliability.**
- Uptime SLA, observability, graceful source-outage handling.

---

## Architecture sketch (host-agnostic)

```
Sources (Confluence, Notion, GitHub, Google, llms.txt/OpenAPI, Slack, catalogs)
   │  connectors — pull content + per-user ACLs, incremental sync
   ▼
Permission-aware knowledge base  (Postgres + vector; ACL enforced per query)
   │
   ├── Persona/role engine  (seeded from SSO/HRIS + short convo)
   ├── Ranking + path builder  (deterministic first pass → LLM re-rank)
   ├── First-success / milestone tracking
   └── Ramp analytics + content-gap engine
   │
Surfaces:  Web portal · Slack bot · (later) IDE ext
Identity:  SSO (SAML/OIDC) · SCIM · RBAC
Deploy:    multi-tenant SaaS │ single-tenant │ VPC │ BYO-LLM
```

Most of the middle (persona → ranking → path → analytics) is **already built**
and portable from the Notion prototype. The new heavy lifting is **connectors +
permission-aware ingestion + identity + compliance** — i.e., the enterprise
shell around a proven core.

---

## Phased build — what's required WHEN (avoid gold-plating pre-revenue)

**Phase 0 — Design-partner MVP (land 1 team).**
Required now: **permission-aware ingestion** (non-negotiable even at MVP —
you're touching real internal data), **SSO (OIDC)**, 2–3 connectors (Confluence
or Notion + GitHub + third-party docs), single-tenant deploy, role/team-aware
path, first-success tracking, basic admin + source attribution.
*Not yet:* SOC 2, BYOK, VPC, Slack connector, full RBAC.

**Phase 1 — First paid / mid-market.**
Add: SOC 2 Type I→II, audit logs, full RBAC + SCIM, multi-tenant isolation,
DevEx analytics dashboards, more connectors (Google, GitLab), DPA/GDPR,
security-questionnaire readiness.

**Phase 2 — Enterprise up-market.**
Add: VPC/self-host, BYO-LLM / private endpoints, BYOK, data residency, SAML edge
cases, pen tests, Slack + service-catalog connectors, SLA.

Rule: don't build a Phase-2 feature to win a Phase-0 customer. Let real deals
pull each tier.

---

## Risks & open questions (the killers)
1. **Permission-aware ingestion is genuinely hard.** Underestimate it and you
   ship a data-leak. It gates everything.
2. **Connector sprawl.** Every customer's stack differs; connectors are endless
   maintenance. Start with the 3 that cover the most ground.
3. **Glean adjacency.** Well-funded; could move into onboarding. Defense =
   guided ramp + role-awareness, and partnering with catalogs (Backstage) rather
   than fighting search.
4. **Long enterprise sales + security review.** Slower first revenue; you need a
   friendly design partner to start.
5. **Build-vs-buy.** Eng orgs *can* build this. Why buy? → connector maintenance,
   permission-aware infra, and ramp analytics they don't want to own.
6. **Cold-start per customer.** Value needs their content wired in. Day-one hook:
   the guided path + a one-crawl content-gap audit, before analytics accrue.

---

## Validation plan (test the buyer before the heavy build)
**Stage 0 — Discovery (2 weeks, zero new code).** 8–10 calls with Heads of
DevEx / Platform Eng / VP Eng at 200–5,000-person eng orgs. Ask: *"What's your
ramp time to first PR, how do you know where new hires get stuck, and would you
pay to move that number?"* Kill criterion: no real "I'd pay" pain → it's a
portfolio piece, not a company.
**Stage 1 — Wedge demo (1 week).** Public "adaptive onboarding for [popular
API]" → inbound + content.
**Stage 2 — Design partner.** One team, real docs, permission-aware, instrument
ramp. If the number moves and they'd pay → product-market signal.

---

## What already exists (head start)
- Proven core: multi-source ingest + classify, persona model, deterministic
  ranking (unit-tested, 0/10 persona contrast), guided path, first-success
  verification, ramp/insights analytics. Portable from the Notion prototype.
- Public artifact + audience: the YouTube episode, tutorial repo, tweet.
- A documented point of view on the problem space (19 platform findings).

The enterprise work (connectors, permission-aware ingest, identity, compliance)
is *new* — but it's a shell around a core you've already validated technically.

---

## Next 2 weeks (proposed)
1. **Discovery calls (Stage 0)** — the single highest-leverage move. Book 8–10.
2. Port the core engine to host-agnostic (Postgres + minimal web/Slack surface).
3. Spike the hard part early: a **permission-aware** Confluence *or* Notion +
   GitHub connector for one tenant — prove the ACL-at-query-time model before
   anything else.
4. Stand up the public wedge demo (Stage 1) for inbound + content.
5. Decide after Stage 0: pursue as a company, or bank it as portfolio + content.
