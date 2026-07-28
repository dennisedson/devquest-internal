# Episode 1 — Director's Notes & Shot List

Production companion to `VIDEO-SCRIPT-SERIES.md`. The script has the words;
this has the how — what's on screen, where it comes from, what to click, what
"good" looks like, and when to retake. Read the whole thing once before you
record anything.

---

## The core structure (confirming the plan)

1. **Intro** — the docs (overwhelm), then the **finished Custom Agent** in
   action. This is the payoff shown FIRST, so the viewer knows where this goes.
2. **The rest** — build the foundation from scratch (scaffold → sync →
   database → one tool), live and real.

### The one continuity trap: intro ≠ what you build

The intro shows the **full DevQuest agent** — persona ranking, a living guide
page, the insights digest. What you actually build on camera is the
**foundation**: `docsSync` + a simple `recommendDoc` keyword tool. That's
correct for a pilot, but you MUST bridge it in narration or it reads as a
bait-and-switch. Two places already handle this:
- End of the intro, land the line "this is where it goes — let me show you
  how it starts."
- The tool beat says "search," not "ranking"; the close teases Episode 2's
  persona brain.

Keep those. Don't show persona/guide-page footage during the build half.

---

## Two projects, one account (what's where)

| Purpose | Project | Deployed as | Agent used |
|---|---|---|---|
| Intro payoff (persona, guide, insights) | the full repo (`src/`) | `DevQuest` (already deployed) | full **DevQuest** Custom Agent |
| The build (scaffold → sync → tool) | `~/Desktop/notionTemp` (real `ntn workers new` scaffold + our overlay) | `episode1-demo` | a **minimal** agent with only `recommendDoc` |

Both live in one workspace; they don't collide (different DB titles: "DevQuest
Docs Knowledge Base" vs "Docs Index").

---

## Pre-production checklist (do ALL before rolling)

**Accounts / workers**
- [ ] Full DevQuest worker deployed and its agent working (for the intro)
- [ ] `~/Desktop/notionTemp` scaffold present, our `src/index.ts` overlaid,
      `npm run check` clean; deploy it as `episode1-demo` and run `docsSync`
      once so the "Docs Index" DB is populated for the tool beat
- [ ] Minimal Custom Agent created, `recommendDoc` attached, read-only tool
      set to auto-approve (no permission popups on camera)
- [ ] Intro's full-DevQuest agent: a clean, rehearsed conversation staged
      (persona fills, guide page exists, insights row populated)

**Staging the artifacts**
- [ ] Personas DB, guide page, and a populated DevQuest Insights week row all
      exist and look good BEFORE recording the intro (do a throwaway run first,
      then film)
- [ ] `developers.notion.com` open in a clean browser tab (no clutter, logged
      in or not — just the docs)

**Environment / setup**
- [ ] Terminal: large font (18pt+), high-contrast theme, wide window; prompt
      shortened (no long path). `cd ~/Desktop/notionTemp` ready.
- [ ] Editor: large font, one file open (`src/index.ts`), other tabs closed;
      `.agents/skills/` reachable in the file tree for the skill reveal
- [ ] `npm install` already run in notionTemp (so `deploy` isn't waiting on it)
- [ ] Screen recording at 1080p+ / 60fps if possible; hide desktop clutter,
      silence notifications, hide the dock/menu-bar extras
- [ ] Mic test; quiet room

**Credits**
- [ ] Confirm the workspace has AI credits — the intro montage and the tool
      beat both need live agent runs. Capture ALL agent footage in one session.

---

## Recording order (NOT the edit order)

Shoot to protect credits and momentum, then assemble in script order.

1. **Credited agent block (one sitting):** intro's full-DevQuest conversation +
   b-roll (persona filling, guide page, insights row), THEN the tool-beat
   `recommendDoc` chat. Get these while credits are live.
2. **Free Workers/CLI block:** the fresh-scaffold shot, the code holds
   (Primitive/tool), the deploy → trigger → status sequence, the Docs Index
   database reveal.
3. **Voiceover:** record narration last, to final picture, so pacing matches.
   (Or scratch-track during capture, then re-record clean.)
4. **Safety pass:** one full happy-path take of everything as fallback footage.

---

## Shot list (in script/edit order)

Durations are targets; the script's timing table is the budget. "SRC" = capture
source.

### BEAT 1 — Cold open / intro (0:00–1:20)

| # | On screen | SRC | Action / notes | Good = |
|---|---|---|---|---|
| 1.1 | developers.notion.com getting-started | Browser | Slow scroll down the sidebar during "160 pages" lines | Feels like "too much" |
| 1.2 | The docs' AI chat (brief) | Browser | Hover/click the docs AI widget as you say "there's even an AI chat" | Viewer sees you're fair to the docs |
| 1.3 | Montage: persona DB fills | Notion | 2s — a persona row gaining fields | Motion, not static |
| 1.4 | Montage: a guide page | Notion | 2s — scroll the living guide; land here on "grows as they grow" | The artifact reads as real |
| 1.5 | Montage: insights digest | Notion | 2s — the DevQuest Insights row/page | "there's a payoff for teams too" |
| 1.6 | (optional) full agent chat, 1 line | Notion | The finished agent answering — the "where it goes" proof | Only if it doesn't bloat the intro |

Bridge line to land before Beat 2: *"That's where it goes. Let me show you how
it starts."*

### BEAT 2 — The Primitive (1:20–2:10)

| # | On screen | SRC | Action / notes | Good = |
|---|---|---|---|---|
| 2.1 | `notionTemp/src/index.ts` | Editor | HOLD on the `worker.database(...)` block for the "declare the database" line | Viewer reads the DB declaration |
| 2.2 | same file | Editor | Scroll to `worker.sync(...)` for "then a sync fills it" | Clean scroll, no hunting |

Whole file is ~85 lines — fine to show it fits on a screen or two.

### BEAT 3 — The Build (2:10–3:05)

| # | On screen | SRC | Action / notes | Good = |
|---|---|---|---|---|
| 3.1 | Fresh scaffold | Terminal | `ntn workers new` in a THROWAWAY (`/tmp`), show the generated file tree ~3s | Proves "empty → project" |
| 3.2 | The skill reveal | Editor/Finder | Open `.agents/skills/` — point at `sync/SKILL.md` | Substantiates the "/sync skill" line |
| 3.3 | Deploy | Terminal | `ntn workers deploy` (from notionTemp) → completes in seconds | Fast, no errors |
| 3.4 | Trigger + status | Terminal | `ntn workers sync trigger docsSync` → `ntn workers sync status` (HEALTHY + DB link) | Green health, visible link |
| 3.5 | The database | Notion | Open "Docs Index": ~160 rows, Title/URL/Link | The magic payoff of the beat |

Note on 3.1/3.3: film the throwaway scaffold for the "new" shot, but DEPLOY from
`~/Desktop/notionTemp` (which has our real code). Cut between them; don't try to
build the real sync live in the throwaway.

### BEAT 4 — One tool (3:05–3:45) — Option A (keyword search)

| # | On screen | SRC | Action / notes | Good = |
|---|---|---|---|---|
| 4.1 | `worker.tool("recommendDoc"…)`, held on `schema` | Editor | Show ONLY the tool + its schema. Do NOT show `fetchDocs` | Viewer sees "typed input" |
| 4.2 | Minimal agent chat | Notion | *"What docs should I read about databases?"* → agent calls recommendDoc → short list of real doc pages + links | Result MATCHES the code shown |

**Locked as Option A:** the on-screen code is `recommendDoc` = keyword TITLE
search, no persona. The chat must be a keyword search, NOT persona ranking. Do
NOT film the full DevQuest agent here.

Two hard setup requirements for 4.2:
- **Pick a topic whose word is in MANY titles:** "databases", "files", or
  "comments" (each returns a full list). AVOID "webhooks" — only one doc is
  titled that, so you'd get a one-item result.
- **The `docsSync` must have run first** or `fetchDocs` throws "Docs Index not
  found — run the sync first." Trigger it before this take.
- Give the minimal agent a one-line instruction ("When asked what to read about
  a topic, call recommendDoc and list the results") so it reliably calls the
  tool on take one.

### BEAT 5 — Try It + tease (3:45–4:30)

Gotcha beat cut (Dennis's call). Close now carries the season tease in VO
("personalized guide, team context, practice exercises").

| # | On screen | SRC | Action / notes | Good = |
|---|---|---|---|---|
| 5.1 | Repo / TRY-IT.md | Editor/Browser | Flash the repo + TRY-IT.md | "you can do this too" |
| 5.2 | End card | Graphic | Repo URL + "TRY-IT.md — build your own in 15 min" + Ep 2 title | Clean, legible, on for 3s+ |

---

## Retake triggers (stop and redo if…)

- A permission popup appears on camera (fix: set the tool to auto-approve)
- The terminal shows a stale path, a wrong worker name, or a red error you don't
  address in narration
- The agent produces persona-ranked output during the tool beat (wrong agent)
- Beta latency stalls > ~3s with no cut planned (either jump-cut it or name it)
- The database reveal shows 0 rows (the sync didn't run — trigger it first)
- Spoken numbers don't match the code (recount: tools, rules, docs)

## Latency / beta handling

Notion is beta; agent and deploy steps can lag. Two sanctioned moves:
- **Jump-cut** the wait in the edit.
- **Name it** on camera once: "beta latency — I'll trim it." Showing you
  understand the platform's maturity is a plus, not a flaw.

## Post-production / edit notes

- Assemble in script order from the recording blocks.
- Captions/lower-thirds for each primitive the first time it appears: **Worker**,
  **Sync**, **Managed database**, **Tool**, **Custom Agent**.
- Keep code readable: zoom/scale so viewers can actually read `src/index.ts`.
- Music low; duck under narration.
- Verify total runtime < 5:00 (hard requirement). Cut order if over: the
  optional intro agent line → the tool-beat chat → tighten the cold open.
  Never cut the Primitive, the Build, or the tool payoff.
- End card on screen long enough to read the repo URL (≥3s).

## Asset checklist (have these before editing)

- [ ] Intro browser scroll + docs AI clip
- [ ] Three montage clips (persona / guide / insights)
- [ ] Primitive code holds (database, sync)
- [ ] Fresh-scaffold tree + `.agents/skills/` reveal
- [ ] Deploy → trigger → status sequence
- [ ] Docs Index database reveal (populated)
- [ ] Tool code hold (schema) + "databases" search agent chat
- [ ] Repo/TRY-IT flash + end-card graphic
- [ ] Clean voiceover track
- [ ] One full safety take
