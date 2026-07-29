# Episode 1 — YouTube description

> Chapters below are pulled from your actual transcript (runtime ~4:59).
> Every link is a placeholder in [ADD: ...] — fill before publishing.

---

## Title (pick one)

1. I built a tool to learn a tool — Notion's new Developer Platform (Ep. 1: Workers)
2. Sync any data into Notion with Workers + the `ntn` CLI — DevQuest Ep. 1
3. Notion for developers? I built onboarding *on* Notion — DevQuest Ep. 1

---

## Description

I did the most stereotypical developer thing possible: I built a tool… to learn
the tool. I wanted to learn Notion's brand-new developer platform — and the docs
are good, but they're one-size-fits-all, and I didn't know where to start. My
daughter's been reading those choose-your-own-adventure books… so what if the
docs worked like that?

This is Episode 1 of building **DevQuest** — adaptive developer onboarding, built
on Notion itself. We start at the beginning: **Notion Workers, managed databases,
and the `ntn` CLI.**

In about 100 lines of TypeScript we build a **sync** that pulls Notion's docs
index into a database and classifies every page — creating the database schema
*and* a daily cron without touching an API or standing up a server — then give a
**Custom Agent** a **tool** to search it. One file, one deploy command.

It's a series — a new episode per platform primitive, each with its own code
branch so you can follow along exactly. (No promises on the unicorn princess at
the end of the adventure. But you never know.)

### 🔗 Code & follow-along
- Tutorial repo (Episode 1 branch): https://github.com/dennisedson/devquest-tutorial/tree/episode-1
- Step-by-step build guide (every line commented): https://github.com/dennisedson/devquest-tutorial/blob/episode-1/TRY-IT.md
- Notion Workers docs: https://developers.notion.com/workers/get-started/overview
- Get the `ntn` CLI: `curl -fsSL https://ntn.dev | bash`

### 🧰 What you'll learn
- What a Notion Worker is, and how **syncs** and **tools** fit together
- Declaring a **managed database in code** — Notion creates and migrates it for you
- Deploying to Notion's runtime with the `ntn` CLI
- Giving a **Custom Agent** a typed tool that's validated on every call

### ⏱ Chapters
0:00 A tool to learn a tool
0:58 What we're building + Notion Workers
1:35 Scaffolding with the ntn CLI
1:57 The code: database, sync, and tool
3:28 Deploy + the synced Docs Index database
4:15 Wiring up the Custom Agent
4:37 What's next + try it yourself

### 📺 The series
This is Episode 1. Next up: the tool gets a brain — persona-aware ranking, so
two different developers get two completely different paths from the same code.
Subscribe so you don't miss it.

### 💬 Got ideas or questions?
Drop them in the comments — I read them, and they'll shape where the series goes.

---

#Notion #NotionAPI #DeveloperTools #TypeScript #AIagents #DevTools #buildinpublic

---

## Pinned comment (optional)

Building this live, I hit a few real platform gotchas — the biggest: a tool
called by a Custom Agent runs with the *agent's* permissions, so you have to
share the database with the agent or it finds nothing. Full write-up + the
fix is in the repo's guide: https://github.com/dennisedson/devquest-tutorial/blob/episode-1/TRY-IT.md
