# Workers announcement — tweet drafts

Placeholders: https://youtu.be/chjwqRv90l0 = YouTube link, https://github.com/dennisedson/devquest-tutorial = tutorial repo link.
Honesty guardrail: "no API calls" is scoped to *creating the database* — the
tool does call the API. Keep that scoping per-line; never headline "zero API
calls" for the whole app.

---

## A — Punchy standalone (the concept, tightened)

I did the most stereotypical dev thing possible: I built a tool to learn a tool.

~130 lines. One file. Notion Workers:

→ a database — no `databases.create`
→ a daily sync — no server, no cron
→ a tool my Notion agents can call — no extra infra

One deploy command. That's it.

▶️ https://youtu.be/chjwqRv90l0  ·  code → https://github.com/dennisedson/devquest-tutorial

---

## B — Thread opener (leads the series)

Notion has a developer platform now. I wasn't sure what to make of it either.

So I built developer onboarding *on* Notion — a docs index that keeps itself in
sync and a custom agent that reads it — in one small TypeScript file.

How Workers actually feel to use 🧵👇

  ↳ (2/) Declare a database in code, deploy, and Notion creates it — schema and
  all. Add a column later? Change the code, deploy, done. I never touched a
  database API.

  ↳ (3/) A "sync" pulls Notion's docs into that database on a daily schedule.
  No server, no cron job, no infra — it runs on Notion's runtime.

  ↳ (4/) Then a "tool" — a typed function my Custom Agent can call. Ask it
  "where do I start with webhooks?" and it searches the real, synced docs.

  ↳ (5/) That's the whole app. Episode 1 of a series — code + a commented
  build-along guide here: https://github.com/dennisedson/devquest-tutorial. Full video: https://youtu.be/chjwqRv90l0

---

## C — Choose-your-own-adventure hook (most human)

My daughter's been reading choose-your-own-adventure books.

So I made Notion's dev docs work like one: ask an agent "where do I start?" and
get a path built for *you*, not the average reader.

Built on Notion Workers — ~130 lines, one file, one deploy.

▶️ https://youtu.be/chjwqRv90l0  ·  https://github.com/dennisedson/devquest-tutorial

---

## D — One-liner (quote-tweet / reply fuel)

Notion Workers, in one breath: declare a database in code (Notion builds it),
sync external data on a schedule (no server), and hand your custom agents a
typed tool — all in one TypeScript file, one deploy. https://youtu.be/chjwqRv90l0

---

## Posting notes
- Attach a 15–30s clip (the deploy → Docs Index populating → agent returning
  docs) — the DB filling in is the money shot; video tweets outperform links.
- If you're not on Premium (280 char cap): A, C, D fit; B is a thread.
- Best single bet: **A** with the clip. **C** if you want reach beyond devs.
- Tag/relevant: @NotionDevs (they may amplify a genuine build on launch).
