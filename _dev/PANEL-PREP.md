# Panel Prep — Founding Developer Advocate (Notion)

Onsite: lunch + **three 45-min interviews**. This is the study sheet. Technical
deep-dives + the 19 platform findings live in `INTERVIEW-NOTES.md`; the tweet
drafts in `TWEET-DRAFTS.md`. Drill the **Land this** anchors, not the paragraphs.

---

## How they told you to show up (bake this into EVERY answer)

- **Depth > breadth.** Fewer things, more detail. No whirlwind tours. Pick ONE
  story and go deep on the specific challenge and exactly what you did.
- **Your contribution, not "we".** They explicitly flagged this. Say "I decided,"
  "I built," "I diagnosed" — not "the team" or "the company."
- **Outcomes & impact, not inputs.** Don't list what you did — say what changed
  because of it. (You have real ones: the video shipped, 19 findings with fixes,
  a runnable repo, a working demo that produces 0/10-overlap guidance.)
- **Ask clarifying questions.** It's collaborative by design — restate the
  question, confirm scope before diving in. They *want* this.
- **Curiosity > perfect answers.** Especially interview 1. Show you're genuinely
  excited and can explain *why* something matters, not just what it is.

---

## Contents
1. Interview 1 — Storytelling (the tweet)  ← you completed the pre-work
2. Interview 2 — Community-building (Slack pre-work — DO THIS LIVE)
3. Interview 3 — Technical fluency & collaboration (docs pre-work)
4. Behavioral / judgment (STAR — bring 2–3 non-DevQuest stories)
5. Questions to ask THEM
6. Traps & one-liners

---

## 1. Interview 1 — STORYTELLING (45 min)
*Assessing: how you engage technical audiences, communicate ideas, think about
DX. They'll discuss your tweet — framing, audience, intended takeaway.*

### Have crisp answers to their three stated questions:

**Who did you write for?**
Be specific — don't say "developers." I wrote for the developer who assumes
extending Notion is heavyweight — the "Notion? for developers?" skeptic — plus
the indie hacker / builder scrolling the launch who'll try something this
weekend. Not existing API power users; the person who hasn't started yet.
- **Land this:** I wrote for the developer who thinks this is *hard*. The
  tweet's whole job is to prove it isn't.

**What framing did you choose, and why?**
The "**without [X]**" pattern — each line removes an expected pain: a database
*without an API call*, a daily sync *without a server*, a tool *without infra*.
Framing = effort-collapse, because the #1 barrier to adopting a new platform is
**perceived difficulty** ("can I actually do this?"), not missing features. And
I led with the keynote to ride the launch moment and signal I'm part of it.
- **Land this:** I framed for perceived-effort, not features. Removing the
  "this is hard" objection is what converts a scroll into a `ntn workers new`.

**What did you want them to take away?**
Exactly one thing: *extending Notion with real code is now trivially easy — you
could build something real in one file today.* Then a soft CTA: watch the build,
try it. One tweet, one idea, one action.
- **Land this:** one tweet = one takeaway = one action. "It's easy now, and
  here's proof."

### Likely follow-ups
- **"Why do Workers matter?"** They turn Notion from *where your data lives* into
  *something you can program* — syncs pull context in, tools let agents act on
  it, all on Notion's runtime with no infra. For developers that collapses the
  gap between "Notion has my team's context" and "I can build on it." *(Show
  genuine excitement here — they value curiosity over polish.)*
- **"How would you announce it differently for a different audience?"** For
  enterprise: lead with "no servers to manage, OAuth + rate limits built in."
  For AI builders: "give your agents deterministic tools, a fraction of the
  token cost." Same feature, reframed around each audience's pain. *(This shows
  audience-awareness — the core DevRel skill.)*
- **"Walk me through the thinking, not just the tweet."** My video is the long
  version of the same story: build in public, one primitive at a time, honest
  about friction. The tweet is the hook; the series is the payoff. Storytelling
  at two lengths for the same idea.

### If they critique the tweet — agree fast, show range
Don't defend. "Totally — here's a version that leads with the outcome instead of
the mechanics," and offer variant C (the choose-your-own-adventure hook) as a
more human, wider-reach alternative. Showing you have *multiple* framings for
*multiple* audiences is the win, not defending one.

---

## 2. Interview 2 — COMMUNITY-BUILDING (45 min)
*Assessing: how you engage a technical audience, experiment, and measure success.
Pre-work: 10 min in the Notion Devs Slack, come with observations.*

### ⚠️ DO THE PRE-WORK LIVE — I can't see the Slack. Go look, then capture:
Use this observation framework (what to actually look for):
- **Activity & responsiveness:** How fast do questions get answered? By staff or
  by peers? Dead channels vs. alive ones?
- **Who's talking:** Notion employees only, or real external builders? Is there a
  core of power users emerging?
- **Question types:** Getting-started confusion? Bugs? "Is this possible?"
  feature questions? (Tells you where the funnel leaks.)
- **Signal vs. noise:** Is it a support queue, or a community? Are people sharing
  what they built, or only asking for help?
- **Onboarding:** What happens when someone new joins — welcomed? Pointed
  anywhere? Or silence?
- **Gaps:** No "show-and-tell" channel? No office hours? No pinned starter path?
  No recognition for helpers?

**Structure your answer as they asked: "what's working" + "opportunities."**
- Working (be generous — credit first): [fill from what you see]
- Opportunities (concrete, not "engage more"): e.g., a #show-your-work channel to
  turn askers into sharers; weekly office hours to make staff-answers scale;
  a pinned "first Worker in 15 min" path; a champions/recognition loop.
- **Land this:** name what's working specifically, then 2–3 concrete
  experiments — not vague "post more."

### Likely questions + Land-this
**How do you build a developer community from near-zero?**
Seed public wins. Take the builders already showing up on launch, make them
absurdly successful, and make it visible — their wins recruit the next wave.
Give them a place (Slack), a reason to return (real content cadence), and status
(feature what they build). Community is a *byproduct of developers succeeding in
public*, not an event you throw.
- **Land this:** community = public developer success, compounded. Seed the
  first wins, make them visible.

**How do you experiment / what's a program you'd run?**
Small, measurable bets. Example: a "build-along" challenge tied to the video
series — ship an episode, invite the community to build the same primitive, feature
the best in the next episode. Measures itself (submissions, completions) and
compounds (content → community → more content).
- **Land this:** I run experiments with a built-in metric and a compounding
  loop, not one-off events.

**How do you measure community success?**
Health over headcount: **answer-rate and time-to-answer**, **% of questions
answered by peers vs. staff** (the real "is it self-sustaining" signal),
**returning contributors**, and **things-built-and-shared**. Vanity: raw member
count.
- **Land this:** peer-answer-rate is the number — it means the community runs
  without me.

---

## 3. Interview 3 — TECHNICAL FLUENCY & COLLABORATION (45 min)
*Assessing: partnering with eng/product, making feedback actionable, driving
results cross-team WITHOUT authority. Pre-work: 10 min in the docs, 1–2
improvements.*

### You have an unfair advantage: you already found the docs gaps by building.
Pick **2 improvements that show range** — one correctness, one experience. These
come straight from your 19 findings:

**Improvement A (correctness / high-stakes): The web docs contradict the SDK —
and Notion's own scaffold.** The Workers api-client guide shows 2022-era shapes
(`notion.databases.query({ database_id })`), but the injected client is v5
(`notion.dataSources.query`, `initial_data_source`). Worse: the scaffold's own
`.agents/INSTRUCTIONS.md` uses the *correct* v5 shapes. So a human reading the
published docs writes broken code, while an agent reading the scaffold writes
working code. This is the *first-API-call* moment — the highest-stakes place to
be wrong.
- **Fix:** single-source the examples — generate the web-guide snippets from the
  same tested reference the scaffold ships, so they can't drift.
- **Impact framing:** this is where a new developer's very first attempt fails —
  fixing it directly moves activation.

**Improvement B (experience / high-frequency): "Share it with the agent/
integration" isn't surfaced where developers hit the wall.** The single most
common silent failure: `search()` returns nothing because the DB/page isn't
shared with the connection — but the guidance is buried (in `.agents/`, or
scattered), not step 1 of getting-started, and the error is silent.
- **Fix:** a prominent permissions/sharing callout in the getting-started flow +
  a diagnostic hint on empty results ("shared with this connection?").
- **Impact framing:** removes the #1 dead-end — I hit it *on camera* and it cost
  me a recording session.

*(Backup improvement: the Workers/CLI docs are missing from `llms.txt` — the
platform's own machine-readable index omits its newest docs. Quick, ironic win.)*

### The collaboration half — how you drive the fix without authority
This interview is as much about *how you'd get these shipped* as the ideas:
- **Actionable format.** My findings are already written problem → impact →
  proposed fix (show them `INTERVIEW-NOTES.md`). Eng/docs teams can act on that;
  a vague "docs are confusing" they can't.
- **Prioritize by developer impact, not annoyance.** I'd lead with the ones that
  break *activation* (first API call, first share), because that's the metric
  product already cares about — I speak their language, not just mine.
- **Bring evidence, not opinions.** "I hit this live, here's the repro" beats
  "I think." Reproducible + a proposed fix + tied to a metric = a ticket eng
  actually wants.
- **Single source of truth.** For the docs/SDK drift, I wouldn't just file the
  fix — I'd propose the *systemic* fix (generate examples from tested code) so it
  never recurs. That's the difference between patching and partnering.
- **Land this:** I make feedback shippable — reproducible, fix-attached,
  tied to a metric product owns — and I fix the system, not just the symptom.

### Likely questions
- **"How do you make community feedback actionable for eng?"** → the format
  above: repro + impact + proposed fix, prioritized by the funnel stage it
  breaks. I'm a translator between "developers are frustrated" and "here's the
  ticket."
- **"Disagree with an eng/product decision?"** → the search-discovery example
  (INTERVIEW-NOTES #16/#17): I disagreed with relying on it, documented *why*,
  proposed exposing the data source ID, and shipped a workaround so nothing
  blocked. Disagreement + proposed fix + non-blocking stopgap.
- **"You have no authority — how do you get eng to prioritize your thing?"** →
  Make it the path of least resistance: pre-diagnosed, pre-repro'd, tied to
  *their* metric. I bring the ticket 80% done and framed in their terms.

---

## 4. Behavioral / judgment (STAR — bring your own too)

> DevQuest gives you strong stories. But have **2–3 non-DevQuest career stories**
> ready — they want range, and "your contribution / outcomes not inputs."

- **Turned developer friction into a fix (live):** the on-camera "database not
  found" — diagnosed the agent-permissions gap in real time, fixed it, wrote it
  up so the next person hits the fix not the wall. *Outcome:* the repo's guide
  now prevents that failure for every follower.
- **Was wrong, corrected in public:** first agent instructions too soft → agent
  ignored the tool → looked broken on take 1. I was wrong about prompt
  directiveness; tightened it; it became the teaching moment. *Outcome:* better
  demo + a reusable lesson on grounding.
- **Built with no spec:** DevQuest end-to-end from "build something with the new
  tools." *Outcome:* shipped MVP + series + 19 findings.
- **[YOUR STORY] slots to prepare:** mentoring/leveling a dev, a hostile/skeptical
  audience you won over, a public-content win with real numbers, cross-team
  influence without authority. **Pick ones with a measurable outcome.**

---

## 5. Questions to ask THEM (founding candidates MUST have sharp ones)
- How will you measure whether this DevRel hire is working at 6 and 12 months?
- Who owns the developer relationship today, and what changes when I start?
- How does developer feedback flow into the roadmap now — and how do you *want*
  it to?
- What's the 12-month vision for Workers and the External Agents API?
- What does "founding" mean here — building the function, or executing a plan
  that exists?
- In your view, where's the platform's biggest developer-experience gap right now?
- A year in, what makes you say "hiring them was obviously right"?

---

## 6. Traps & one-liners
- **"Managed DBs are read-only, but you add columns?"** → Read-only = *row data*
  (syncs write rows). *Schema* is code + deploy. Two mechanisms.
- **"Isn't that in the `.agents` skills already?"** → Yes — that's the point: it's
  in the scaffold, not the web docs a dev reads first. A *placement* problem.
- **"Tests passed but it broke live."** → `exec` uses my personal token, the
  agent uses its own scoped token — different permission contexts (#16). Test the
  agent path, not just exec.
- **Identity** → "Not cryptographically — personalization-grade; real fix is one
  line of platform support I've specified."
- **Don't oversell.** DevQuest-as-product is blocked on ~4 platform items;
  DevQuest-as-proof is done. Knowing the difference = judgment.
- **Credit before critique.** Lead with what the platform gets right (deploy
  loop, agent skills, managed syncs) *before* the findings. Always.
- **When stuck:** ask a clarifying question. It's rewarded here, not penalized.
