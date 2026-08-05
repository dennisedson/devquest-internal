# DevQuest Web Portal — Progress View UI/UX Design

Status: approved (pending final spec review)
Scope: fulfills the "Web portal UI/UX design" item deferred by
`2026-08-04-devquest-stack-design.md`. Covers the learner-facing progress
view in full detail (visual theme, layout, and a trail/game mechanic).
Admin path-template editor and DevEx dashboard are covered at a high level
only — their screen layouts are deferred to a follow-up pass.

## Context

The stack design spec established the architecture (Postgres + pgvector,
persona/ranking engine, connectors) but explicitly deferred all UI/UX
design. This spec picks it up for the progress view — the screen every new
hire sees first and most often, which also establishes the shared visual
language (theme, chrome) the other two screens inherit.

The repo's working name (`notionDocsChooseYourOwnAdventure`) turned out to
be more than a placeholder: this design leans into a literal
Choose-Your-Own-Adventure / Oregon Trail framing for the progress view,
scoped to that screen only.

## Visual theme

**Style direction: Developer Tool.** Dark background, monospace accents,
IDE/terminal-inspired chrome (comparable to GitHub dark or VS Code) —
speaks the audience's native visual language. Applied consistently across
all three screens (progress view, admin editor, DevEx dashboard).

**Theming**: dark and light variants both exist, with system-preference
detection as the default and a manual toggle available everywhere. Not
scoped to a single screen — this is a cross-cutting requirement.

**Narrative theme scope**: the Oregon Trail / CYOA framing (trail-map
visuals, journey language, game mechanic below) applies **only to the
progress view**. The admin editor and DevEx dashboard stay in the plain
dev-tool style — no game framing — since their audience (admins,
engineering leadership, and buyers evaluating the product) benefits more
from a credible, data-dense presentation than from narrative flavor.

## Progress view: layout

Sidebar-as-trail-map + main content pane:

- **Sidebar**: renders the user's onboarding path as waypoints connected
  by a dotted trail line, top to bottom. Completed waypoints are marked
  done; the current waypoint is highlighted; future waypoints are dimmed.
  This is a themed reskin of a straightforward sidebar checklist — the
  underlying structure is simple, the presentation is trail-themed.
- **Main pane**: shows the current waypoint's real content — ranked
  resources from the persona/ranking engine, presented as the active
  "scene." When a waypoint is a fork (see below), the main pane presents
  the choice between routes.

**Forking**: when a waypoint offers alternate routes (mapped from the
ranking engine's alternate candidate resources, e.g. "read the guide
first" vs. "pair with a teammate"), the sidebar trail **visually
branches** at that point and rejoins after. Both branches remain visible
and navigable after a choice is made — picking one does not lock out or
retire the other. A user can go back and complete the sibling branch
later. This was an explicit requirement: the mechanic is "which route
first," not "pick one forever."

If the ranking engine has no alternate candidate for a given waypoint
(e.g. sparse connector data), the waypoint simply doesn't fork — a single
path is a valid, non-error state.

## Progress view: game mechanic

The trail is not purely decorative — it carries real mechanics tied to
real onboarding signals.

- **Waypoints** are mostly plain steps, but some are **challenges**:
  waypoints with a real pass/fail signal derived from existing milestone
  tracking (e.g., "open your first PR" passes on merge, fails on
  repeated CI failure or staleness past a threshold).

- **Inventory** — resources the user engages with along the trail
  (guides read, access granted) become inventory items. Some challenges
  *require* specific items in inventory before they can be attempted
  (e.g., "Open your first PR" requires having collected "Style guide" and
  "Repo access" first). This is the mechanism that makes engaging with
  onboarding content functionally necessary rather than cosmetic.

- **Status meters** (e.g., Momentum / Confidence / Team Trust) reflect
  soft progress and deplete on real friction signals (repeated CI
  failure, a stalled milestone).

- **Checkpoints** — every challenge is immediately preceded by a
  checkpoint (major milestones, the same ones already tracked via the
  GitHub webhook in the stack spec). This placement is deliberate: it
  guarantees a fail never replays anything beyond the challenge itself.

- **Fail / reset semantics**: hitting a fail condition on a challenge
  resets *only that challenge attempt* — the status meter for the
  current attempt resets, and the user retries the same challenge from
  its immediately-preceding checkpoint. Because checkpoints sit directly
  before their challenge, "retry from checkpoint" and "retry this
  challenge" are the same action — no intervening waypoints get
  replayed. Previously earned badges, previously collected inventory,
  and previously completed real-world milestones are **never** taken
  away. The game layer never punishes real work already done; it only
  gates forward progress on the current attempt.

- **Badges** — awarded at checkpoints/major milestones. Persistent
  achievement shelf, shareable/screenshottable moment.

- **Random encounters** — real friction events (CI failure, merge
  conflict, blocked review) surface as trail "encounters" rather than a
  bare error state. If the user is carrying the inventory item relevant
  to that encounter, it resolves with a contextual shortcut or hint;
  without it, the encounter shows the fuller manual guidance instead.
  This is the mechanic that makes inventory functionally useful — per
  explicit steer, this is the most important piece of the system, since
  it's what rewards having engaged with earlier content.

### Data model implications

This extends the stack spec's Postgres schema — no new event
infrastructure is needed, since the existing GitHub webhook milestone
pipeline is the signal source for challenge pass/fail and encounter
triggers. New conceptual entities (concrete schema is implementation-plan
detail, not fixed here): waypoints (including fork structure), challenges
(pass/fail criteria, required inventory), inventory item definitions +
per-user acquisition, checkpoints, badge definitions + per-user awards,
encounter definitions (trigger condition + assisting item mapping), and
per-user status meter values.

## Admin editor & DevEx dashboard (high-level only)

Both stay in the plain dark/light dev-tool theme — no trail/game framing.
Screen layouts are deferred to a follow-up design pass. Per the stack
spec's component descriptions:

- **Admin path-template editor**: where DevEx admins configure onboarding
  paths per role/team. Will additionally need UI for defining waypoints,
  marking which are challenges, setting their inventory requirements, and
  authoring encounter content (trigger condition + assisting item) — new
  surface area introduced by the progress-view mechanic above.
- **DevEx dashboard**: cohort/team-level ramp analytics (never
  individual-level, per the stack spec's privacy requirement). Charts and
  aggregates; could optionally surface aggregate mechanic data (e.g.,
  which encounters most commonly block a cohort) as a future enhancement,
  not required for initial scope.

Both remain thin clients over the same API layer — no new backend shape
beyond the game-mechanic data model above.

## Error handling

- **No alternate candidate for a fork**: waypoint renders as a single
  path, not an error state.
- **Challenge with no clear pass/fail signal available** (e.g., a
  milestone type without webhook coverage): falls back to manual
  "mark done," consistent with the stack spec's existing pattern for
  steps that can't be auto-detected.
- **Encounter with no relevant inventory item held**: shows full manual
  guidance — never blocks the user, only offers less of a shortcut.
- **Fail/reset**: scoped strictly to the current challenge attempt (see
  above) — banked progress (badges, inventory, completed milestones)
  must never regress on a fail event. Any implementation bug that causes
  banked progress to be lost on fail is a release-blocking defect.

## Testing

Extends the stack spec's existing Testing section with mechanic-specific
coverage:

- **Checkpoint/fail-reset logic**: unit tests asserting a fail event
  never removes previously banked badges, inventory items, or completed
  milestones — only resets the current challenge attempt and its status
  meter. This is the highest-risk piece of new logic (see Error
  handling) and should be treated with the same rigor as the stack
  spec's ACL enforcement tests.
- **Fork navigation**: E2E test that a completed branch's sibling remains
  visible and completable afterward (not retired on choice).
  Frontend component tests for the branching trail-map render.
- **Encounter/item matching**: unit tests verifying an encounter resolves
  with the assisted (shortcut) variant when the relevant item is held,
  and the full manual variant otherwise.
- **Badge awarding**: unit tests that badges trigger exactly at their
  defined checkpoint/milestone, once, not on every subsequent visit.
- **Theming**: component tests for dark/light/system-preference
  resolution and the manual toggle override.

## Open items (deferred, not blocking this spec)

- Admin path-template editor screen layout — high-level content
  described above; visual design deferred to a follow-up pass.
- DevEx dashboard screen layout — high-level content described above;
  visual design deferred to a follow-up pass.
- Concrete waypoint/challenge/encounter content for the initial
  onboarding path(s) — authoring detail, left to implementation.
- Exact concrete Postgres schema for the new game-mechanic entities —
  left to the implementation plan.
