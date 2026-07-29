# Panel Prep — Founding Developer Advocate

A scannable study sheet for the 4-hour onsite. Each answer is ~30–60 seconds
spoken (don't over-talk). The **Land this** line is the one point to make sure
survives if you ramble. Drill those.

Companion: technical deep-dives + the 19 platform findings live in
`INTERVIEW-NOTES.md`. This doc is the *role* prep.

> ⚠️ The **Motivation & Fit** answers are scaffolds — the "why" has to be
> genuinely yours. Rewrite them in your own words; don't recite mine.

---

## Contents
1. Motivation & fit (make these yours)
2. The founding angle — first 90 days
3. DevRel strategy & prioritization
4. Measuring DevRel success
5. Behavioral / judgment (STAR)
6. The build (cross-ref)
7. Questions to ask THEM
8. Traps & one-liners

---

## 1. Motivation & fit  *(rewrite in your voice)*

**Why Notion? Why now?**
Notion spent years as the tool everyone's context already lives in — and just
opened that up to developers and agents. That's a rare moment: a huge install
base, a brand-new platform, and no established developer community yet. Founding
DevRel here isn't maintaining a garden; it's planting one. I want to be the
person who makes the first thousand developers successful on it.
- **Land this:** big audience + brand-new platform + no community yet = the
  founding opportunity. I want in at the start, not year three.

**Why leave building to advocate?**
I never stopped building — I just noticed the part I care most about is the
*gap between a developer and their first win*. Advocacy is engineering pointed
at that gap: you build the thing, feel every rough edge, and turn it into
docs, tools, and product feedback. DevQuest is literally that instinct — a tool
to shorten someone's path to their first success.
- **Land this:** I advocate by building. The demo is proof, not a pivot away
  from engineering.

**Why you?**
You gave me a take-home and I shipped a working product, a content series, and
nineteen specific platform findings with proposed fixes — before day one.
That's the job running live. I don't theorize about developer experience; I go
be the developer, hit the walls, and come back with the map.
- **Land this:** I already did the job on the take-home. Hire the audition.

---

## 2. The founding angle — first 90 days

Frame every answer around: **be the platform's hardest user → close the loop →
build the engine → set the baseline.**

**What do you build first — there's no playbook?**
Days 1–21: become the hardest user on the platform. Build real things on
Workers and Agents, live the onboarding cold, and catalogue every friction
point (I've started — 19 so far). Read every doc; map the gaps.
Weeks 3–6: stand up the product-feedback loop — get findings to the product and
docs teams in a format they act on, on a cadence, and fix/PR the worst docs
gaps myself.
Weeks 6–9: start the content engine — the tutorial series, quickstarts, an
example gallery; seed the community (the Notion Dev Slack already exists).
Weeks 9–12: define the metrics that matter, baseline them, and recruit a
handful of design-partner builders to amplify.
- **Land this:** first I earn the right to have opinions by being the user;
  then feedback loop, then content, then metrics. In that order.

**How do you know it's working before the metrics exist?**
Qualitative first: are developers getting to their first deployed Worker
without DMing me? Is the product team shipping fixes from my findings? Are the
first community members answering *each other's* questions? Those leading
signals show up weeks before any dashboard.
- **Land this:** leading indicators are behavioral, not numeric — self-serve
  success, feedback shipped, community answering itself.

---

## 3. DevRel strategy & prioritization

**Docs vs. content vs. community vs. product feedback — how do you prioritize
with no team?**
By the funnel stage that's most broken *right now*. Today Notion's is early:
awareness is spiking from the launch, but the "first successful build" step is
where people fall off — so developer experience and docs come first, because
content and community amplify a leaky funnel into a bigger leak. Fix activation,
then pour content on top, then let community compound it.
- **Land this:** fix the leakiest funnel stage first. Right now that's
  first-build activation — docs + DX before reach.

**How would you grow the community from near-zero?**
Start with the builders already showing up on launch and make them absurdly
successful and visible — their wins are the best recruiting. Give them a place
(the Slack), a reason to return (a real content cadence), and status (feature
what they build). Community is a byproduct of developers succeeding in public,
not an event you throw.
- **Land this:** community is a byproduct of public developer success — seed
  the first wins, make them visible, give them a home.

**Content strategy?**
The series is the model: build in public, one primitive per episode, honest
about the rough edges, every episode shipping runnable code on its own branch.
Teaching-by-building beats reference docs for adoption because it lowers the
"can I actually do this?" barrier — which is exactly the barrier DevQuest was
built to lower.
- **Land this:** teach by building in public, ship runnable code, be honest
  about friction — that's what earns developer trust.

---

## 4. Measuring DevRel success

**How do you measure it?**
Tie it to developer activation and the product's north star, not vanity metrics.
The ones I'd instrument: **time-to-first-successful-API-call** and
**time-to-first-deployed-Worker** (activation), **number of Workers deployed /
integrations shipped** (adoption), **docs task-completion** (are people finishing
the thing they came to do), community growth *and answer-rate* (health, not just
headcount), and **qualified product feedback shipped** (the loop is working).
Bonus: DevQuest itself already instruments time-to-first-success — I built the
metric before I pitched it.
- **Land this:** activation + adoption + docs completion + community health +
  feedback shipped. Not follower counts. And I already instrument
  time-to-first-success.

**What's a vanity metric you'd refuse to be judged on?**
Raw follower/impression counts. They reward reach over developer success — you
can trend and still have nobody shipping. I'd rather move first-deploy rate by
5% than 10x a tweet.
- **Land this:** reach ≠ activation. Judge me on developers shipping.

---

## 5. Behavioral / judgment (STAR)

> Use real stories. DevQuest gives you several; supplement with your own career
> history where marked [YOUR STORY].

**A time you turned a frustrated developer around / handled friction.**
I *was* that developer, on camera. Mid-recording, my agent's tool kept failing
— "database not found" — even though the data was right there. Instead of faking
it, I diagnosed it live: a tool called by a Custom Agent runs with the *agent's*
permissions, so the DB has to be shared with the agent. I fixed it, then wrote
it up so the next person hits the fix instead of the wall. That empathy — "I
hit this exact thing" — is the whole job.
- **Land this:** I don't route around developer pain, I reproduce it and
  document the fix. The best advocacy is "I hit this too, here's the way out."

**A time you disagreed with a product/technical decision.**
The platform's search-based discovery is elegant but fails silently for agents
(a fresh DB isn't indexed yet, or isn't shared). I disagreed with leaning on it,
so I documented *why*, proposed a concrete fix (expose the data source ID to
tool contexts), and shipped a workaround in the meantime. Disagreement is only
useful if it comes with a proposed fix and doesn't block shipping.
- **Land this:** disagree with a documented reason + a proposed fix + a
  working stopgap. Never just complain.

**A time something you made flopped / you were wrong.**
[YOUR STORY — pick a real one.] DevQuest version: my first agent instructions
were too soft, so the agent answered from its own knowledge instead of calling
my tool — it looked broken on my first take. I was wrong about how directive
the prompt needed to be. I tightened it ("never answer from memory; always call
the tool"), and it became a teaching moment about grounding. Being wrong fast
and correcting in public is the content.
- **Land this:** I fail fast, in public, and turn the correction into the
  lesson. That *is* the content.

**A time you built something with no clear spec.**
DevQuest, end to end. "Build something with the new dev tools" — no spec. I
scoped it to a real pain (docs onboarding), shipped an MVP, and mapped a whole
series and roadmap around it. Founding DevRel is that with no spec, permanently.
- **Land this:** ambiguity is where I'm most comfortable — I scope to a real
  problem and ship, then expand.

**[YOUR STORY] — a career example of:** mentoring/leveling up other devs,
handling a hostile audience, a big public talk/content win, cross-team
influence without authority. *Have 2–3 non-DevQuest stories ready — the panel
will want to see range beyond this one project.*

---

## 6. The build (cross-reference)

Technical Q&A is already drafted in `INTERVIEW-NOTES.md` → "Anticipated panel
questions": four persona fields, deterministic scoring, identity without
platform support, what breaks at scale, "aren't you pushing too hard." Skim
those the morning of. The two most likely: **"walk me through the build"**
(practice the 2-minute version) and **"what would you do differently."**

**Walk me through the build (2-min version).**
One Notion Worker. A daily *sync* pulls Notion's docs into a managed database
and classifies each page — schema declared in code, no API call, no server.
A *tool* lets a Custom Agent search that database. The intelligence isn't in the
code — it's ~13 rules of plain English in the agent's prompt. Tools do the
deterministic work; the agent does the fuzzy reasoning. That split is the whole
architecture, and it's why the same tools produce totally different guidance for
a Python beginner vs. a TS veteran.
- **Land this:** tools for state, AI for reasoning — deterministic machinery,
  conversational surface. No decision trees.

---

## 7. Questions to ask THEM  *(a founding candidate MUST have sharp ones)*

- How will you measure whether this DevRel hire is working at 6 and 12 months?
  (Tells you if they've thought it through — and if the metrics are sane.)
- Who owns the developer relationship today, and what happens to that when I
  start?
- How does developer/product feedback flow into the roadmap right now — and how
  do you want it to?
- What's the 12-month vision for the developer platform? Where do Workers and
  the External Agents API go next?
- What does "founding" mean here — am I building the function, or slotting into
  an existing plan?
- Where is the platform's biggest developer-experience gap in your own view?
- What would make you say, a year from now, "hiring this person was obviously
  right"?

---

## 8. Traps & one-liners

- **"Aren't managed DBs read-only? But you said you just add a column."** →
  Read-only = *row data* (only syncs write rows). *Schema* is declared in code
  and Notion migrates it on deploy. Two different mechanisms.
- **"Isn't that in the `.agents` skills already?"** (re: any gotcha) → Yes —
  and that's my point: the guidance lives in the scaffold, not the web docs a
  developer reads first. It's a *placement* problem.
- **"Your tests passed but it broke live."** → Because `exec` uses my personal
  token and the agent uses its own scoped token — different permission contexts.
  That gap is finding #16, and the lesson is: test the agent path, not just exec.
- **Identity question** → "We don't, cryptographically — it's
  personalization-grade, and the real fix is one line of platform support I've
  specified."
- **Don't oversell.** DevQuest-as-shippable-product is blocked on ~4 platform
  items; DevQuest-as-proof-of-what's-possible is done. Knowing the difference
  reads as judgment.
- **Credit before critique.** Lead with what the platform gets right (the deploy
  loop, the agent skills, managed syncs) *before* the 19 findings. Always.
