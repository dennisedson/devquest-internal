# DevQuest (standalone) — Product Brief

Working doc, v0. Decoupled from Notion. Honest, not a pitch deck — the point is
to find the fastest way to learn whether this is real, not to talk ourselves
into it.

---

## One-liner

**Adaptive onboarding for any developer platform** — turn a company's docs into
a personalized, guided path that ends in a developer's first working build, and
give their DevRel/docs team analytics on where onboarding actually breaks.

Not a docs chatbot. A path to first success, plus the comprehension data no one
has today.

---

## The problem

Every API/dev-tool company pours money into acquisition and docs, then loses
developers in the same dark stretch: **the gap between "signed up" and "first
successful call."** Two failures compound:

1. **For the developer:** docs are one-size-fits-all. A Python beginner and a
   TypeScript veteran land on the same getting-started page. Most bounce before
   their first win because the path isn't theirs.
2. **For the company:** they're blind to *why*. They have pageviews and search
   terms — they do **not** know which docs get started-but-abandoned, where
   people stall, or how long first-success actually takes. Activation is the
   metric that matters and it's a black box.

Activation is the whole ballgame for dev tools (it's the top of every
retention/expansion curve), and it's the least-instrumented part of the funnel.

---

## Why now

- Every dev company now ships an `llms.txt` / OpenAPI / structured docs — a
  machine-readable surface to build on (didn't exist 2 years ago).
- Cheap, good LLMs make persona inference + conversational delivery trivial.
- The "AI on your docs" wave primed buyers to expect AI in docs — but it's
  converging on Q&A, leaving *activation* wide open.

---

## What it is (product)

A layer a company installs over their docs:

1. **Ingest** their docs (llms.txt / OpenAPI / sitemap) → a classified,
   queryable knowledge base. (Already built.)
2. **Adapt** — infer a lean developer persona (goal, language, experience, API
   comfort) through a short conversation, no quiz. (Already built.)
3. **Guide** — hand back a sequenced reading path that ends in a **runnable
   first project**, with progress tracking. (Built; exercises/verification
   prototyped.)
4. **Verify first success** — confirm the developer's first real API call and
   time-stamp it. (Built — `verify_first_call`.)
5. **Report** — a weekly digest for the docs/DevRel team: who's showing up,
   which docs are recommended-but-never-completed (content gaps), where people
   stall, time-to-first-success by cohort. (Built — `insights`.)

Surfaces: a widget embedded in the company's docs site, a Slack/Discord bot, or
an MCP server. Platform-agnostic.

---

## Decoupled architecture (what survives leaving Notion)

| Layer | Notion build | Standalone |
|---|---|---|
| Docs ingest + classify | `docs-parser`, sync | **Portable as-is** (already multi-source) |
| Persona + ranking | `persona`, `query-docs` | **Portable as-is** |
| Guide + exercises + first-success | guide-page tools, `verify_first_call` | **Portable** (logic; re-surface the UI) |
| Comprehension analytics | `insights` | **Portable as-is** |
| Host | Notion Workers | any serverless (Vercel/Cloudflare) |
| Chat surface | Notion Custom Agents | web widget / Slack / MCP |
| Store | Notion databases | Postgres |

~70% of the concept is portable. The coupling was runtime, surface, and store —
all swappable. The IP (persona → ranking → path → verification → analytics) is
platform-neutral.

---

## ICP & buyer

- **ICP:** API-first / dev-tool companies with real docs and an activation
  problem — Series A–C, big enough to feel funnel leak, small enough to lack a
  dedicated docs-analytics team. (Think: the next Stripe/Twilio/Resend, not
  Stripe itself on day one.)
- **Champion / budget:** Head of DevRel or Docs — someone *measured on
  activation* and currently flying blind. The insights layer is their hook; the
  developer-facing guide is what they deploy.
- **User:** the developer onboarding to that platform.

The buyer's pain (no activation visibility) and the user's pain (impersonal
docs) are solved by the same product — that alignment is the good news.

---

## The wedge vs. incumbents

The "AI + docs" space is active and converging on **Q&A**: kapa.ai, Inkeep,
Mintlify AI, Markprompt all answer questions about your docs. That's a real,
crowded, commoditizing category — and it's a **different job** than ours.

- **Them:** reactive. Developer has a question → bot answers. Optimizes for
  deflection/support.
- **Us:** proactive. Developer arrives lost → we build the *path* and drive them
  to first success. Optimizes for **activation**.

The two most-defensible pieces, said plainly:
1. **Activation, not answers.** A sequenced path ending in a working build +
   verified first success. Q&A bots don't own the journey; we do.
2. **Comprehension analytics.** Not "top questions asked" (some bots surface
   that) — *"which recommended docs never get completed, where the guided path
   drops off, and time-to-first-success by cohort."* That's journey-level data
   that only exists because we own the journey. It's the thing a DevRel lead
   can take to the docs team and act on.

> ⚠️ Validate current competitor positioning before leaning on this — the space
> moves fast, and some incumbents are edging toward "onboarding." The wedge has
> to stay *activation + journey analytics*, or we're just another docs bot.

---

## Moat / defensibility (honest)

- **Weak at first:** the classification/ranking is deterministic heuristics
  today — thin, easy to copy. Needs the LLM-rerank hybrid to be genuinely good.
- **Gets stronger with usage:** the analytics compound — the more developers
  onboard, the better the content-gap and stall data, which is exactly what the
  buyer can't get elsewhere. That's the real flywheel, but it's a *data* moat
  that only exists after adoption (cold-start risk, below).
- **Distribution/brand:** the build-in-public series is a genuine, already-live
  distribution asset most competitors don't have.

---

## Business model (options to test)

- **SaaS, per-docs-site + usage** (developers onboarded / MAU). Land on one
  docs property, expand.
- **Anchored to value:** priced against activation lift — harder to sell, but
  the honest framing ("we moved your first-deploy rate") is strong if true.
- **Wedge/free tier:** "adaptive onboarding for [popular public API]" as a free,
  public demo → inbound from that platform's devs *and* from other companies'
  DevRel leads who want it for their own docs.

---

## Risks & open questions (the ones that kill it)

1. **Is the pain hair-on-fire, or vitamin?** Activation matters to everyone, but
   do teams *buy* for it, *build* it, or *live with it*? → customer discovery,
   not code.
2. **Cold-start on analytics.** The insights need usage to be valuable. What
   delivers value on **day one**, before there's data? (Likely: the guided path
   itself + a docs-gap audit from a single crawl.)
3. **Ranking quality.** The deterministic pass is a demo, not a product. Does the
   path actually feel personalized enough to change behavior? Needs real users.
4. **"Just another docs AI" perception.** Category noise could drown the
   activation framing. Positioning discipline required.
5. **GTM to DevRel/docs is real work.** Long-ish sales, fragmented budget owners.
   Who signs?
6. **Build-vs-buy.** A DevRel team that *can* build this (they're technical)
   might just… build it. Why buy? (Answer must be: analytics depth + time +
   maintenance they don't want to own.)

---

## Cheapest validation plan (don't rebuild yet)

**Stage 0 — Talk (1–2 weeks, zero code).** 8–10 conversations with Heads of
DevRel/Docs at Series A–C dev-tool companies. One question: *"How do you know
where developers get stuck before their first success — and would you pay to
see it?"* If they don't feel the pain, stop.

**Stage 1 — Public demo (1 week).** Point the existing engine at one popular
public API's docs (e.g. Stripe or Resend). Ship "adaptive onboarding for
[X]" on the web. Measure: who tries it, who asks "can I get this for *my*
docs?" This is also content — it feeds the series.

**Stage 2 — One design partner.** Get one company to point it at their real
docs. Instrument time-to-first-success + content gaps. If the number moves and
they'd pay to keep it → you have a product. If not → you learned cheaply.

Kill criteria: if Stage 0 doesn't surface real "I'd pay for this" pain, this is
a great portfolio piece and content engine — not a company. Knowing that early
is the win.

---

## What already exists (the head start)

- A working engine: multi-source docs ingest + classify, persona model,
  deterministic ranking (unit-tested, 0/10 persona contrast), guided path,
  first-success verification, weekly insights aggregation.
- A public artifact + audience: the YouTube episode, the tutorial repo, the
  tweet — distribution most pre-seed founders don't have on day one.
- Deep, documented knowledge of the problem space (19 platform findings).

You're not starting from a blank page. You're starting from a prototype, an
audience, and a point of view.

---

## Next 2 weeks (proposed)

1. Reframe the engine repo to be host-agnostic (swap Notion store/surface for
   Postgres + a minimal web chat) — a weekend of work; most logic is portable.
2. Line up 8–10 DevRel/docs discovery calls (Stage 0).
3. Stand up the "adaptive onboarding for [popular API]" public demo (Stage 1) —
   doubles as the next content drop.
4. Decide after Stage 0 + 1: company, or content-engine-and-portfolio. Both are
   good outcomes; pick with data.
