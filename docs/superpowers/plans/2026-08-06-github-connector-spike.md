# GitHub Connector Spike Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove the platform's ACL model works end to end against real synced content from a real source (GitHub), surfaced through a local CLI you can actually run and see two different users get two different, correctly-filtered result sets.

**Architecture:** A GitHub fetcher pulls README + `docs/**.md` from a public repo via the GitHub REST/raw APIs (no auth needed). A sync step writes fetched docs into the existing `documents` table via `withServiceRole`. A YAML ACL fixture (hand-authored, not synced from GitHub's real permission model) maps users/teams to documents by path glob, writing `acl_entries` rows the same way. A query step runs Postgres full-text search under `withUserContext`, so RLS — not application code — decides what each user sees. A small CLI (`npm run cli -- <command>`) ties it together.

**Tech Stack:** TypeScript/Node (existing `platform/` package), native `fetch` (Node 22 built-in, no HTTP client dependency), `js-yaml` for the ACL fixture, Postgres full-text search (`tsvector`/`GIN`, no new external search dependency), Vitest.

## Global Constraints

- Node >=22.0.0, npm >=10.9.2. TypeScript strict mode, ESM, imports use explicit `.js` extensions per `nodenext` resolution — matches every existing file in `platform/`.
- No eslint in this repo. `tsc --noEmit` (`npm run check`) is the lint gate.
- **All ACL-protected table access (`documents`, `embeddings`, `acl_entries`, `tenants`) must go through `withUserContext` (reads) or `withServiceRole` (writes) — never a raw `pool.query()`.** This is the foundation's core security invariant; every task below follows it.
- No live network calls in any automated test. GitHub API interaction is tested via a mocked `global.fetch` (helper built in Task 2, reused in Tasks 3 and 7). Live GitHub access only happens in Task 6's manual smoke-test step, against `octocat/Spoon-Knife` (GitHub's own stable public demo repo — see the Task 6 revision note for why this replaced the originally-planned `octocat/Hello-World`).
- Search is Postgres full-text search only (`tsvector`/`ts_rank`) — no embeddings, no Voyage AI, per the spec's explicit scope decision. Don't add a search dependency.
- Single fixed demo tenant (`DEMO_TENANT_ID` constant, Task 6) for CLI convenience. Automated tests (Tasks 1, 3, 4, 5, 7) each create and clean up their own tenant via `randomUUID()` — never share `DEMO_TENANT_ID`, so a developer's local CLI usage never collides with test runs.
- New code lives under `platform/src/connectors/`, `platform/src/demo-tenant.ts`, `platform/src/cli.ts`, and one new migration. Don't modify existing foundation files except `platform/package.json`/`package-lock.json` (new dependencies: `js-yaml`, `tsx`).

---

### Task 1: Full-text search migration

**Files:**
- Create: `platform/migrations/1735776120000_documents-fulltext-search.js`
- Create: `platform/test/db/fulltext-search.test.ts`

**Interfaces:**
- Consumes: the `documents` table from the foundation schema.
- Produces: `documents.search_vector` (generated `tsvector` column), GIN index `documents_search_vector_idx`. Task 5's `searchDocs` queries this column directly.

- [ ] **Step 1: Write the migration**

Create `platform/migrations/1735776120000_documents-fulltext-search.js`:

```javascript
export const shorthands = undefined;

export const up = (pgm) => {
	pgm.sql(`
		ALTER TABLE documents
		ADD COLUMN search_vector tsvector
		GENERATED ALWAYS AS (
			to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, ''))
		) STORED;
	`);
	pgm.createIndex("documents", "search_vector", { method: "gin", name: "documents_search_vector_idx" });
};

export const down = (pgm) => {
	pgm.dropIndex("documents", "search_vector", { name: "documents_search_vector_idx" });
	pgm.sql(`ALTER TABLE documents DROP COLUMN search_vector;`);
};
```

- [ ] **Step 2: Apply it**

```bash
cd platform
docker compose up -d postgres
npm run migrate up
```

Expected: output ending in a `pgmigrations` insert for `1735776120000_documents-fulltext-search`.

- [ ] **Step 3: Write the failing test**

Create `platform/test/db/fulltext-search.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("full-text search", () => {
	const tenantId = randomUUID();
	let deployDocId: string;
	let unrelatedDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Search')", [tenantId]);

			const deployDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'test', 'doc-deploy', 'Deploy Guide', 'How to deploy the service to production') RETURNING id`,
				[tenantId],
			);
			deployDocId = deployDoc.rows[0].id;

			const unrelatedDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'test', 'doc-unrelated', 'FAQ', 'Frequently asked questions about billing') RETURNING id`,
				[tenantId],
			);
			unrelatedDocId = unrelatedDoc.rows[0].id;
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		});
		await pool.end();
	});

	it("matches a document whose content contains the search term", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client
				.query(
					`SELECT id FROM documents WHERE tenant_id = $1 AND search_vector @@ plainto_tsquery('english', $2)`,
					[tenantId, "deploy"],
				)
				.then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).toEqual([deployDocId]);
	});

	it("does not match a document with no relevant terms", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client
				.query(
					`SELECT id FROM documents WHERE tenant_id = $1 AND search_vector @@ plainto_tsquery('english', $2)`,
					[tenantId, "deploy"],
				)
				.then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).not.toContain(unrelatedDocId);
	});
});
```

- [ ] **Step 4: Verify the test is meaningful, then confirm it passes**

The migration already applied in Step 2, so this test should pass on the first run rather than failing first — that's expected for a schema-verification test, not a bug. Verify it's actually testing something (not a tautology) by temporarily querying for a term that appears in neither document (e.g. `"nonexistent"`) and confirming zero rows come back; then run the real test.

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test -- fulltext-search
```

Expected: PASS — both tests green.

- [ ] **Step 6: Commit**

```bash
git add platform/migrations/1735776120000_documents-fulltext-search.js platform/test/db/fulltext-search.test.ts
git commit -m "platform: full-text search column + index on documents"
```

---

### Task 2: GitHub fetcher

**Files:**
- Create: `platform/src/connectors/github.ts`
- Create: `platform/test/fixtures/github-api-mock.ts`
- Create: `platform/test/connectors/github.test.ts`

**Interfaces:**
- Produces: `platform/src/connectors/github.ts` exporting `interface FetchedDoc { path: string; content: string; url: string }`, `interface FetchRepoDocsOptions { pathPrefix?: string }`, `async function fetchRepoDocs(owner: string, repo: string, options?: FetchRepoDocsOptions): Promise<FetchedDoc[]>`. Task 3 consumes this directly.
- Produces: `platform/test/fixtures/github-api-mock.ts` exporting `interface GithubApiFixture { owner: string; repo: string; defaultBranch: string; tree: Array<{ path: string; type: string }>; files: Record<string, string> }` and `function mockGithubApi(fixture: GithubApiFixture): void`. Tasks 3 and 7 reuse this to avoid live network calls.

- [ ] **Step 1: Write the fetcher**

Create `platform/src/connectors/github.ts`:

```typescript
export interface FetchedDoc {
	path: string;
	content: string;
	url: string;
}

export interface FetchRepoDocsOptions {
	pathPrefix?: string;
}

export async function fetchRepoDocs(
	owner: string,
	repo: string,
	options: FetchRepoDocsOptions = {},
): Promise<FetchedDoc[]> {
	const pathPrefix = options.pathPrefix ?? "docs";

	const repoInfoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
	if (!repoInfoRes.ok) {
		throw new Error(`GitHub repo not found or inaccessible: ${owner}/${repo} (status ${repoInfoRes.status})`);
	}
	const repoInfo = (await repoInfoRes.json()) as { default_branch: string };
	const branch = repoInfo.default_branch;

	const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
	if (!treeRes.ok) {
		throw new Error(`GitHub tree fetch failed for ${owner}/${repo}@${branch} (status ${treeRes.status})`);
	}
	const tree = (await treeRes.json()) as { tree: Array<{ path: string; type: string }> };

	const matchingPaths = tree.tree
		.filter((entry) => entry.type === "blob")
		.map((entry) => entry.path)
		.filter((path) => path === "README.md" || (path.startsWith(`${pathPrefix}/`) && path.endsWith(".md")));

	const docs: FetchedDoc[] = [];
	for (const path of matchingPaths) {
		const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
		const rawRes = await fetch(rawUrl);
		if (!rawRes.ok) {
			console.error(`Skipping ${path}: fetch failed (status ${rawRes.status})`);
			continue;
		}
		docs.push({
			path,
			content: await rawRes.text(),
			url: `https://github.com/${owner}/${repo}/blob/${branch}/${path}`,
		});
	}
	return docs;
}
```

- [ ] **Step 2: Write the shared fetch-mocking test helper**

Create `platform/test/fixtures/github-api-mock.ts`:

```typescript
import { vi } from "vitest";

export interface GithubApiFixture {
	owner: string;
	repo: string;
	defaultBranch: string;
	tree: Array<{ path: string; type: string }>;
	files: Record<string, string>;
}

export function mockGithubApi(fixture: GithubApiFixture): void {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			if (url === `https://api.github.com/repos/${fixture.owner}/${fixture.repo}`) {
				return jsonResponse({ default_branch: fixture.defaultBranch });
			}
			if (
				url ===
				`https://api.github.com/repos/${fixture.owner}/${fixture.repo}/git/trees/${fixture.defaultBranch}?recursive=1`
			) {
				return jsonResponse({ tree: fixture.tree });
			}
			const rawPrefix = `https://raw.githubusercontent.com/${fixture.owner}/${fixture.repo}/${fixture.defaultBranch}/`;
			if (url.startsWith(rawPrefix)) {
				const path = url.slice(rawPrefix.length);
				const content = fixture.files[path];
				if (content === undefined) {
					return textResponse(404, "Not Found");
				}
				return textResponse(200, content);
			}
			throw new Error(`Unmocked fetch URL in test: ${url}`);
		}),
	);
}

function jsonResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		json: async () => body,
		text: async () => JSON.stringify(body),
	} as Response;
}

function textResponse(status: number, body: string): Response {
	return {
		ok: status >= 200 && status < 300,
		status,
		text: async () => body,
		json: async () => JSON.parse(body),
	} as Response;
}
```

- [ ] **Step 3: Write the failing test**

Create `platform/test/connectors/github.test.ts`:

```typescript
import { describe, it, expect, afterEach } from "vitest";
import { vi } from "vitest";
import { fetchRepoDocs } from "../../src/connectors/github.js";
import { mockGithubApi } from "../fixtures/github-api-mock.js";

describe("fetchRepoDocs", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("fetches README and matching docs/ files, skipping non-matching paths", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [
				{ path: "README.md", type: "blob" },
				{ path: "docs/guide.md", type: "blob" },
				{ path: "docs/image.png", type: "blob" },
				{ path: "src/index.ts", type: "blob" },
			],
			files: {
				"README.md": "# Widgets\nWelcome.",
				"docs/guide.md": "# Guide\nHow to use widgets.",
			},
		});

		const docs = await fetchRepoDocs("acme", "widgets");

		expect(docs.map((d) => d.path).sort()).toEqual(["README.md", "docs/guide.md"]);
		expect(docs.find((d) => d.path === "README.md")?.content).toBe("# Widgets\nWelcome.");
		expect(docs.find((d) => d.path === "README.md")?.url).toBe(
			"https://github.com/acme/widgets/blob/main/README.md",
		);
	});

	it("throws a clear error when the repo doesn't exist", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ ok: false, status: 404 }) as Response),
		);

		await expect(fetchRepoDocs("nobody", "nothing")).rejects.toThrow(/GitHub repo not found/);
	});

	it("skips a file that fails to fetch instead of failing the whole sync", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [
				{ path: "README.md", type: "blob" },
				{ path: "docs/broken.md", type: "blob" },
			],
			files: {
				"README.md": "# Widgets",
				// "docs/broken.md" intentionally omitted — mock returns 404 for it
			},
		});

		const docs = await fetchRepoDocs("acme", "widgets");

		expect(docs.map((d) => d.path)).toEqual(["README.md"]);
	});
});
```

- [ ] **Step 4: Run it and confirm it fails**

```bash
npm test -- connectors/github
```

Expected: FAIL — `Cannot find module '../../src/connectors/github.js'`.

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test -- connectors/github
```

Expected: PASS — all 3 tests green.

- [ ] **Step 6: Commit**

```bash
git add platform/src/connectors/github.ts platform/test/fixtures/github-api-mock.ts platform/test/connectors/github.test.ts
git commit -m "platform: GitHub fetcher (README + docs/**.md, no auth needed)"
```

---

### Task 3: Sync — write fetched docs into the schema

**Files:**
- Create: `platform/src/connectors/sync.ts`
- Create: `platform/test/connectors/sync.test.ts`

**Interfaces:**
- Consumes: `fetchRepoDocs`, `FetchRepoDocsOptions` from Task 2; `withServiceRole` from the foundation's `platform/src/db/client.ts`.
- Produces: `platform/src/connectors/sync.ts` exporting `async function syncGithubRepo(pool: Pool, tenantId: string, owner: string, repo: string, options?: FetchRepoDocsOptions): Promise<{ synced: number }>`. Task 6 (CLI) and Task 7 (e2e test) consume this.

- [ ] **Step 1: Write the sync logic**

Create `platform/src/connectors/sync.ts`:

```typescript
import type { Pool } from "pg";
import { withServiceRole } from "../db/client.js";
import { fetchRepoDocs, type FetchRepoDocsOptions } from "./github.js";

function extractTitle(content: string, fallbackPath: string): string {
	const headingMatch = content.match(/^#\s+(.+)$/m);
	if (headingMatch) {
		return headingMatch[1].trim();
	}
	return fallbackPath;
}

export async function syncGithubRepo(
	pool: Pool,
	tenantId: string,
	owner: string,
	repo: string,
	options: FetchRepoDocsOptions = {},
): Promise<{ synced: number }> {
	const docs = await fetchRepoDocs(owner, repo, options);

	await withServiceRole(pool, async (client) => {
		for (const doc of docs) {
			const externalId = `${owner}/${repo}:${doc.path}`;
			const title = extractTitle(doc.content, doc.path);
			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content, url)
				 VALUES ($1, 'github', $2, $3, $4, $5)
				 ON CONFLICT (tenant_id, source, external_id)
				 DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content, url = EXCLUDED.url, updated_at = now()`,
				[tenantId, externalId, title, doc.content, doc.url],
			);
		}
	});

	return { synced: docs.length };
}
```

- [ ] **Step 2: Write the failing test**

Create `platform/test/connectors/sync.test.ts`:

```typescript
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";
import { syncGithubRepo } from "../../src/connectors/sync.js";
import { mockGithubApi } from "../fixtures/github-api-mock.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("syncGithubRepo", () => {
	const tenantId = randomUUID();

	beforeAll(async () => {
		await withServiceRole(pool, (client) =>
			client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Sync')", [tenantId]),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	afterAll(async () => {
		await withServiceRole(pool, (client) => client.query("DELETE FROM tenants WHERE id = $1", [tenantId]));
		await pool.end();
	});

	it("writes fetched docs into the documents table", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [{ path: "README.md", type: "blob" }],
			files: { "README.md": "# Widgets\nWelcome to widgets." },
		});

		const result = await syncGithubRepo(pool, tenantId, "acme", "widgets");
		expect(result.synced).toBe(1);

		const rows = await withServiceRole(pool, (client) =>
			client
				.query("SELECT external_id, title, content, url FROM documents WHERE tenant_id = $1", [tenantId])
				.then((r) => r.rows),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({
			external_id: "acme/widgets:README.md",
			title: "Widgets",
			content: "# Widgets\nWelcome to widgets.",
			url: "https://github.com/acme/widgets/blob/main/README.md",
		});
	});

	it("upserts on re-sync instead of duplicating", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [{ path: "README.md", type: "blob" }],
			files: { "README.md": "# Widgets\nUpdated content." },
		});

		await syncGithubRepo(pool, tenantId, "acme", "widgets");

		const rows = await withServiceRole(pool, (client) =>
			client.query("SELECT content FROM documents WHERE tenant_id = $1", [tenantId]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0].content).toBe("# Widgets\nUpdated content.");
	});
});
```

- [ ] **Step 3: Run it and confirm it fails**

```bash
npm test -- connectors/sync
```

Expected: FAIL — `Cannot find module '../../src/connectors/sync.js'`.

- [ ] **Step 4: Run it and confirm it passes**

```bash
npm test -- connectors/sync
```

Expected: PASS — both tests green, confirming upsert behavior (still 1 row after re-sync, content updated).

- [ ] **Step 5: Commit**

```bash
git add platform/src/connectors/sync.ts platform/test/connectors/sync.test.ts
git commit -m "platform: sync fetched GitHub docs into documents (upsert)"
```

---

### Task 4: ACL fixture — YAML parsing + applying grants

**Files:**
- Create: `platform/src/connectors/acl-fixture.ts`
- Create: `platform/test/connectors/acl-fixture.test.ts`

**Interfaces:**
- Consumes: `withServiceRole` from the foundation's `platform/src/db/client.ts`.
- Produces: `platform/src/connectors/acl-fixture.ts` exporting `interface AclGrant { repo: string; path: string; team: string }`, `interface AclFixture { teams: Record<string, string[]>; grants: AclGrant[] }`, `function matchesGlob(pattern: string, path: string): boolean`, `function parseAclFixture(yamlText: string): AclFixture` (throws on unknown team reference), `async function applyAclFixture(pool: Pool, tenantId: string, fixture: AclFixture): Promise<{ granted: number; warnings: string[] }>`. Task 6 (CLI) and Task 7 (e2e test) consume this.

- [ ] **Step 1: Add `js-yaml`**

```bash
cd platform
npm install js-yaml@^4.1.0
npm install --save-dev @types/js-yaml@^4.0.9
```

- [ ] **Step 2: Write the ACL fixture module**

Create `platform/src/connectors/acl-fixture.ts`:

```typescript
import { load } from "js-yaml";
import type { Pool } from "pg";
import { withServiceRole } from "../db/client.js";

export interface AclGrant {
	repo: string;
	path: string;
	team: string;
}

export interface AclFixture {
	teams: Record<string, string[]>;
	grants: AclGrant[];
}

export function matchesGlob(pattern: string, path: string): boolean {
	const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
	const regexSource = escaped.replace(/\*\*|\*/g, (match) => (match === "**" ? ".*" : "[^/]*"));
	return new RegExp(`^${regexSource}$`).test(path);
}

export function parseAclFixture(yamlText: string): AclFixture {
	const parsed = load(yamlText) as AclFixture;

	for (const grant of parsed.grants) {
		if (!(grant.team in parsed.teams)) {
			throw new Error(`ACL fixture references unknown team "${grant.team}" in grant for ${grant.repo}:${grant.path}`);
		}
	}

	return parsed;
}

export async function applyAclFixture(
	pool: Pool,
	tenantId: string,
	fixture: AclFixture,
): Promise<{ granted: number; warnings: string[] }> {
	const warnings: string[] = [];
	let granted = 0;

	await withServiceRole(pool, async (client) => {
		for (const grant of fixture.grants) {
			const prefix = `${grant.repo}:`;
			const docsResult = await client.query<{ id: string; external_id: string }>(
				`SELECT id, external_id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2`,
				[tenantId, `${prefix}%`],
			);

			const matchedDocs = docsResult.rows.filter((row) => matchesGlob(grant.path, row.external_id.slice(prefix.length)));

			if (matchedDocs.length === 0) {
				warnings.push(`Grant for ${grant.repo}:${grant.path} (team "${grant.team}") matched no synced documents`);
				continue;
			}

			const users = fixture.teams[grant.team];
			for (const doc of matchedDocs) {
				for (const user of users) {
					const existing = await client.query(
						`SELECT 1 FROM acl_entries WHERE tenant_id = $1 AND document_id = $2 AND principal_type = 'user' AND principal_id = $3`,
						[tenantId, doc.id, user],
					);
					if (existing.rows.length === 0) {
						await client.query(
							`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id) VALUES ($1, $2, 'user', $3)`,
							[tenantId, doc.id, user],
						);
						granted++;
					}
				}
			}
		}
	});

	return { granted, warnings };
}
```

- [ ] **Step 3: Write the failing tests**

Create `platform/test/connectors/acl-fixture.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";
import { matchesGlob, parseAclFixture, applyAclFixture } from "../../src/connectors/acl-fixture.js";

describe("matchesGlob", () => {
	it("matches a ** glob across path segments", () => {
		expect(matchesGlob("auth/**", "auth/login.md")).toBe(true);
		expect(matchesGlob("auth/**", "auth/sub/login.md")).toBe(true);
		expect(matchesGlob("auth/**", "faq/general.md")).toBe(false);
	});

	it("matches a single * within one path segment only", () => {
		expect(matchesGlob("*.md", "README.md")).toBe(true);
		expect(matchesGlob("*.md", "docs/guide.md")).toBe(false);
	});

	it("matches an exact path with no wildcard", () => {
		expect(matchesGlob("README.md", "README.md")).toBe(true);
		expect(matchesGlob("README.md", "docs/README.md")).toBe(false);
	});
});

describe("parseAclFixture", () => {
	it("parses a valid fixture", () => {
		const fixture = parseAclFixture(`
teams:
  eng: [alice, carol]
grants:
  - repo: acme/docs
    path: "auth/**"
    team: eng
`);
		expect(fixture.teams.eng).toEqual(["alice", "carol"]);
		expect(fixture.grants).toHaveLength(1);
	});

	it("throws when a grant references an unknown team", () => {
		expect(() =>
			parseAclFixture(`
teams:
  eng: [alice]
grants:
  - repo: acme/docs
    path: "auth/**"
    team: support
`),
		).toThrow(/unknown team "support"/);
	});
});

describe("applyAclFixture", () => {
	const pool = createPool(process.env.DATABASE_URL!);
	const tenantId = randomUUID();
	let authDocId: string;
	let faqDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant ACL Fixture')", [tenantId]);

			const authDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'acme/docs:auth/login.md', 'Login', 'content') RETURNING id`,
				[tenantId],
			);
			authDocId = authDoc.rows[0].id;

			const faqDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'acme/docs:faq/general.md', 'FAQ', 'content') RETURNING id`,
				[tenantId],
			);
			faqDocId = faqDoc.rows[0].id;
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, (client) => client.query("DELETE FROM tenants WHERE id = $1", [tenantId]));
		await pool.end();
	});

	it("grants ACL entries matching the glob, and warns on zero-match grants", async () => {
		const fixture = parseAclFixture(`
teams:
  eng: [alice]
  ghost: [nobody]
grants:
  - repo: acme/docs
    path: "auth/**"
    team: eng
  - repo: acme/docs
    path: "nonexistent/**"
    team: ghost
`);

		const result = await applyAclFixture(pool, tenantId, fixture);

		expect(result.granted).toBe(1);
		expect(result.warnings).toHaveLength(1);
		expect(result.warnings[0]).toMatch(/nonexistent.*matched no synced documents/);

		const aclRows = await withServiceRole(pool, (client) =>
			client
				.query("SELECT document_id, principal_id FROM acl_entries WHERE tenant_id = $1", [tenantId])
				.then((r) => r.rows),
		);
		expect(aclRows).toEqual([{ document_id: authDocId, principal_id: "alice" }]);
	});

	it("is idempotent — re-applying the same fixture grants nothing new", async () => {
		const fixture = parseAclFixture(`
teams:
  eng: [alice]
grants:
  - repo: acme/docs
    path: "auth/**"
    team: eng
`);

		const result = await applyAclFixture(pool, tenantId, fixture);
		expect(result.granted).toBe(0);

		const aclRows = await withServiceRole(pool, (client) =>
			client.query("SELECT id FROM acl_entries WHERE tenant_id = $1", [tenantId]).then((r) => r.rows),
		);
		expect(aclRows).toHaveLength(1);
	});
});
```

- [ ] **Step 4: Run it and confirm it fails**

```bash
npm test -- connectors/acl-fixture
```

Expected: FAIL — `Cannot find module '../../src/connectors/acl-fixture.js'`.

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test -- connectors/acl-fixture
```

Expected: PASS — all 7 tests green (3 `matchesGlob`, 2 `parseAclFixture`, 2 `applyAclFixture`).

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/src/connectors/acl-fixture.ts platform/test/connectors/acl-fixture.test.ts
git commit -m "platform: YAML ACL fixture parsing + applying grants"
```

---

### Task 5: Query — full-text search under RLS

**Files:**
- Create: `platform/src/connectors/query.ts`
- Create: `platform/test/connectors/query.test.ts`

**Interfaces:**
- Consumes: `withUserContext` from the foundation's `platform/src/db/client.ts`; `documents.search_vector` from Task 1.
- Produces: `platform/src/connectors/query.ts` exporting `interface SearchResult { id: string; title: string; path: string; rank: number }`, `async function searchDocs(pool: Pool, tenantId: string, userId: string, searchTerms: string): Promise<SearchResult[]>`. Task 6 (CLI) and Task 7 (e2e test) consume this.

- [ ] **Step 1: Write the query logic**

Create `platform/src/connectors/query.ts`:

```typescript
import type { Pool } from "pg";
import { withUserContext } from "../db/client.js";

export interface SearchResult {
	id: string;
	title: string;
	path: string;
	rank: number;
}

export async function searchDocs(
	pool: Pool,
	tenantId: string,
	userId: string,
	searchTerms: string,
): Promise<SearchResult[]> {
	const rows = await withUserContext(pool, { tenantId, userId }, (client) =>
		client
			.query<{ id: string; title: string; external_id: string; rank: number }>(
				`SELECT id, title, external_id, ts_rank(search_vector, plainto_tsquery('english', $1)) AS rank
				 FROM documents
				 WHERE search_vector @@ plainto_tsquery('english', $1)
				 ORDER BY rank DESC`,
				[searchTerms],
			)
			.then((r) => r.rows),
	);

	return rows.map((row) => ({
		id: row.id,
		title: row.title,
		path: row.external_id.includes(":") ? row.external_id.split(":").slice(1).join(":") : row.external_id,
		rank: row.rank,
	}));
}
```

- [ ] **Step 2: Write the failing test**

Create `platform/test/connectors/query.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";
import { searchDocs } from "../../src/connectors/query.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("searchDocs", () => {
	const tenantId = randomUUID();
	let deployDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Query')", [tenantId]);

			const deployDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'acme/docs:auth/deploy.md', 'Deploy Guide', 'How to deploy the service') RETURNING id`,
				[tenantId],
			);
			deployDocId = deployDoc.rows[0].id;

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', 'alice')`,
				[tenantId, deployDocId],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, (client) => client.query("DELETE FROM tenants WHERE id = $1", [tenantId]));
		await pool.end();
	});

	it("returns matching documents the user has an ACL entry for", async () => {
		const results = await searchDocs(pool, tenantId, "alice", "deploy");
		expect(results).toHaveLength(1);
		expect(results[0]).toMatchObject({ id: deployDocId, title: "Deploy Guide", path: "auth/deploy.md" });
	});

	it("returns nothing for a user with no ACL entry, even though the document matches", async () => {
		const results = await searchDocs(pool, tenantId, "bob", "deploy");
		expect(results).toHaveLength(0);
	});
});
```

- [ ] **Step 3: Run it and confirm it fails**

```bash
npm test -- connectors/query
```

Expected: FAIL — `Cannot find module '../../src/connectors/query.js'`.

- [ ] **Step 4: Run it and confirm it passes**

```bash
npm test -- connectors/query
```

Expected: PASS — both tests green.

- [ ] **Step 5: Commit**

```bash
git add platform/src/connectors/query.ts platform/test/connectors/query.test.ts
git commit -m "platform: full-text search query, RLS-enforced via withUserContext"
```

---

### Task 6: CLI wiring + live smoke test

> **Revised during execution.** The plan originally targeted `octocat/Hello-World` for the live smoke test. The implementer correctly stopped and reported BLOCKED rather than guessing: that repo's README file has no `.md` extension (it's literally named `README`, verified live via `curl`), so the existing (already-reviewed, unmodified) `fetchRepoDocs` matching logic from Task 2 — which only matches `README.md` or `docs/**.md` — matches nothing, and the smoke test's actual point (alice sees a result, bob doesn't) never gets demonstrated. Switched to `octocat/Spoon-Knife` — GitHub's other classic, stable public demo repo — which has a proper `README.md` (confirmed live) containing the text "Well hello there!", so the same `hello` search term still works. No code from Tasks 2/3 changed; only the demo repo target.

**Files:**
- Create: `platform/src/demo-tenant.ts`
- Create: `platform/src/cli.ts`
- Create: `platform/fixtures/demo-acl.yaml`
- Modify: `platform/package.json` (add `cli` script, add `tsx` devDependency)

**Interfaces:**
- Consumes: `syncGithubRepo` (Task 3), `parseAclFixture`/`applyAclFixture` (Task 4), `searchDocs` (Task 5), `withServiceRole`/`createPool` (foundation), `loadEnv` (foundation).
- Produces: `platform/src/demo-tenant.ts` exporting `DEMO_TENANT_ID: string` and `async function setupDemoTenant(pool: Pool): Promise<void>`. Produces a runnable CLI via `npm run cli -- <command>`.

- [ ] **Step 1: Add `tsx` and the `cli` script**

```bash
cd platform
npm install --save-dev tsx@^4.20.6
```

Add to `platform/package.json` `scripts`:

```json
"cli": "tsx src/cli.ts"
```

- [ ] **Step 2: Write the demo tenant module**

Create `platform/src/demo-tenant.ts`:

```typescript
import type { Pool } from "pg";
import { withServiceRole } from "./db/client.js";

export const DEMO_TENANT_ID = "00000000-0000-0000-0000-000000000001";

export async function setupDemoTenant(pool: Pool): Promise<void> {
	await withServiceRole(pool, (client) =>
		client.query(`INSERT INTO tenants (id, name) VALUES ($1, 'Demo Tenant') ON CONFLICT (id) DO NOTHING`, [
			DEMO_TENANT_ID,
		]),
	);
}
```

- [ ] **Step 3: Write the CLI**

Create `platform/src/cli.ts`:

```typescript
import { config } from "dotenv";
config();

import { readFileSync } from "node:fs";
import { loadEnv } from "./config/env.js";
import { createPool } from "./db/client.js";
import { syncGithubRepo } from "./connectors/sync.js";
import { parseAclFixture, applyAclFixture } from "./connectors/acl-fixture.js";
import { searchDocs } from "./connectors/query.js";
import { DEMO_TENANT_ID, setupDemoTenant } from "./demo-tenant.js";

function parseArgs(args: string[]): { flags: Record<string, string>; positional: string[] } {
	const flags: Record<string, string> = {};
	const positional: string[] = [];
	for (let i = 0; i < args.length; i++) {
		if (args[i].startsWith("--")) {
			flags[args[i].slice(2)] = args[i + 1];
			i++;
		} else {
			positional.push(args[i]);
		}
	}
	return { flags, positional };
}

async function main() {
	const [, , command, ...rest] = process.argv;
	const env = loadEnv();
	const pool = createPool(env.databaseUrl);

	try {
		if (command === "setup-demo-tenant") {
			await setupDemoTenant(pool);
			console.log(`Demo tenant ready: ${DEMO_TENANT_ID}`);
			return;
		}

		if (command === "sync") {
			const { flags } = parseArgs(rest);
			if (!flags.repo) throw new Error("sync requires --repo <owner/name>");
			const [owner, repo] = flags.repo.split("/");
			if (!owner || !repo) throw new Error(`--repo must be in the form owner/name, got "${flags.repo}"`);

			const result = await syncGithubRepo(pool, DEMO_TENANT_ID, owner, repo, {
				pathPrefix: flags["path-prefix"],
			});
			console.log(`Synced ${result.synced} documents from ${flags.repo}`);

			if (flags.acl) {
				const yamlText = readFileSync(flags.acl, "utf8");
				const fixture = parseAclFixture(yamlText);
				const aclResult = await applyAclFixture(pool, DEMO_TENANT_ID, fixture);
				console.log(`Granted ${aclResult.granted} new ACL entries`);
				for (const warning of aclResult.warnings) console.warn(`Warning: ${warning}`);
			}
			return;
		}

		if (command === "query") {
			const { flags, positional } = parseArgs(rest);
			if (!flags.user) throw new Error("query requires --user <id>");
			const searchTerms = positional.join(" ");

			const results = await searchDocs(pool, DEMO_TENANT_ID, flags.user, searchTerms);
			if (results.length === 0) {
				console.log("No results.");
			}
			for (const result of results) {
				console.log(`[${result.rank.toFixed(3)}] ${result.title} (${result.path})`);
			}
			return;
		}

		throw new Error(`Unknown command "${command}". Use: setup-demo-tenant | sync | query`);
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
```

- [ ] **Step 4: Write a real ACL fixture for the live smoke test**

Create `platform/fixtures/demo-acl.yaml`:

```yaml
teams:
  eng: [alice]
  support: [bob]

grants:
  - repo: octocat/Spoon-Knife
    path: "README.md"
    team: eng
```

- [ ] **Step 5: Run the live smoke test**

This is the tangible, interactive proof the whole spike exists for. Uses `octocat/Spoon-Knife` — GitHub's other stable, always-public demo repo, so this works without any credentials.

```bash
cd platform
npm run cli -- setup-demo-tenant
npm run cli -- sync --repo octocat/Spoon-Knife --acl fixtures/demo-acl.yaml
npm run cli -- query --user alice hello
npm run cli -- query --user bob hello
```

Expected:
- `setup-demo-tenant`: `Demo tenant ready: 00000000-0000-0000-0000-000000000001`
- `sync`: `Synced 1 documents from octocat/Spoon-Knife` then `Granted 1 new ACL entries` (Spoon-Knife's only markdown file is its README, which contains "Well hello there!")
- `query --user alice hello`: one result line showing the README's title (likely the fallback `README.md`, since the README's heading is `### Well hello there!` — a level-3 heading, which `extractTitle`'s `/^#\s+(.+)$/m` regex correctly does not match, since it requires a line starting with exactly one `#` before the whitespace) and path
- `query --user bob hello`: `No results.` — bob has no ACL entry, this is the actual point

- [ ] **Step 6: Run `npm run check` to confirm no type errors**

```bash
npm run check
```

Expected: clean, no output.

- [ ] **Step 7: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/src/demo-tenant.ts platform/src/cli.ts platform/fixtures/demo-acl.yaml
git commit -m "platform: CLI wiring (setup-demo-tenant/sync/query) + live smoke test"
```

---

### Task 7: End-to-end regression test — the actual point of the spike

**Files:**
- Create: `platform/test/connectors/e2e.test.ts`

**Interfaces:**
- Consumes: `syncGithubRepo` (Task 3), `parseAclFixture`/`applyAclFixture` (Task 4), `searchDocs` (Task 5), `mockGithubApi` (Task 2), `withServiceRole`/`createPool` (foundation).
- Produces: an automated, CI-runnable regression test proving the full sync → ACL → query pipeline is genuinely permission-enforced — the manual smoke test in Task 6 proves it once, live; this proves it every time, in CI.

- [ ] **Step 1: Write the failing test**

Create `platform/test/connectors/e2e.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";
import { syncGithubRepo } from "../../src/connectors/sync.js";
import { parseAclFixture, applyAclFixture } from "../../src/connectors/acl-fixture.js";
import { searchDocs } from "../../src/connectors/query.js";
import { mockGithubApi } from "../fixtures/github-api-mock.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("connector spike end-to-end: sync -> ACL -> query", () => {
	const tenantId = randomUUID();

	beforeAll(async () => {
		mockGithubApi({
			owner: "acme",
			repo: "docs",
			defaultBranch: "main",
			tree: [
				{ path: "README.md", type: "blob" },
				{ path: "docs/auth/login.md", type: "blob" },
				{ path: "docs/faq/billing.md", type: "blob" },
			],
			files: {
				"README.md": "# Acme Docs\nWelcome to the docs.",
				"docs/auth/login.md": "# Login Guide\nHow to deploy the login service.",
				"docs/faq/billing.md": "# Billing FAQ\nHow to update your billing address.",
			},
		});

		await withServiceRole(pool, (client) =>
			client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant E2E')", [tenantId]),
		);

		await syncGithubRepo(pool, tenantId, "acme", "docs");
		vi.unstubAllGlobals();

		const fixture = parseAclFixture(`
teams:
  eng: [alice]
  support: [bob]

grants:
  - repo: acme/docs
    path: "docs/auth/**"
    team: eng
  - repo: acme/docs
    path: "docs/faq/**"
    team: support
`);
		await applyAclFixture(pool, tenantId, fixture);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	afterAll(async () => {
		await withServiceRole(pool, (client) => client.query("DELETE FROM tenants WHERE id = $1", [tenantId]));
		await pool.end();
	});

	it("alice sees the login guide when searching for deploy", async () => {
		const results = await searchDocs(pool, tenantId, "alice", "deploy");
		expect(results.map((r) => r.path)).toEqual(["docs/auth/login.md"]);
	});

	it("bob does not see the login guide at all", async () => {
		const results = await searchDocs(pool, tenantId, "bob", "deploy");
		expect(results).toHaveLength(0);
	});

	it("bob sees the billing FAQ when searching for billing", async () => {
		const results = await searchDocs(pool, tenantId, "bob", "billing");
		expect(results.map((r) => r.path)).toEqual(["docs/faq/billing.md"]);
	});

	it("alice does not see the billing FAQ", async () => {
		const results = await searchDocs(pool, tenantId, "alice", "billing");
		expect(results).toHaveLength(0);
	});

	it("the README is synced but granted to nobody, so neither user sees it", async () => {
		const aliceResults = await searchDocs(pool, tenantId, "alice", "welcome");
		const bobResults = await searchDocs(pool, tenantId, "bob", "welcome");
		expect(aliceResults).toHaveLength(0);
		expect(bobResults).toHaveLength(0);
	});
});
```

- [ ] **Step 2: Run it and confirm it fails**

```bash
npm test -- connectors/e2e
```

Expected: FAIL if any prior task's file is missing; otherwise this should already pass since it only composes already-implemented pieces. If so, verify meaningfulness instead by temporarily commenting out the `applyAclFixture` call and confirming the "alice sees the login guide" test now fails (since alice has no ACL entry without it) — then restore it.

- [ ] **Step 3: Run it and confirm it passes**

```bash
npm test -- connectors/e2e
```

Expected: PASS — all 5 tests green.

- [ ] **Step 4: Run the full suite**

```bash
npm test
npm run check
```

Expected: every test in `platform/test/` passes, typecheck clean.

- [ ] **Step 5: Commit**

```bash
git add platform/test/connectors/e2e.test.ts
git commit -m "platform: e2e regression test proving sync->ACL->query is permission-enforced"
```

---

## Final Review Fixes

The final whole-branch review confirmed the core proof holds (RLS-enforced, ACL-filtered search over real synced content, `withUserContext`/`withServiceRole` intact everywhere), but found 4 Important issues, all with concrete reproductions. User confirmed: fix all 4, including real revocation semantics for #4.

- [x] **Fix 1: `parseAclFixture` shape validation**

Reviewer proved live: a fixture with `eng: alice` (string instead of array) parses without error, then `for (const user of users)` iterates the *string* and inserts one ACL entry per character. Edit `platform/src/connectors/acl-fixture.ts` — replace `parseAclFixture` with:

```typescript
export function parseAclFixture(yamlText: string): AclFixture {
	const parsed = load(yamlText) as unknown;

	if (typeof parsed !== "object" || parsed === null) {
		throw new Error("ACL fixture must be a YAML object with 'teams' and 'grants' keys");
	}
	const { teams, grants } = parsed as { teams?: unknown; grants?: unknown };

	if (typeof teams !== "object" || teams === null || Array.isArray(teams)) {
		throw new Error("ACL fixture 'teams' must be an object mapping team names to arrays of user ids");
	}
	for (const [teamName, users] of Object.entries(teams as Record<string, unknown>)) {
		if (!Array.isArray(users) || !users.every((u) => typeof u === "string")) {
			throw new Error(`ACL fixture team "${teamName}" must be an array of user id strings`);
		}
	}

	if (!Array.isArray(grants)) {
		throw new Error("ACL fixture 'grants' must be an array");
	}
	for (const [index, grant] of grants.entries()) {
		if (
			typeof grant !== "object" ||
			grant === null ||
			typeof (grant as Record<string, unknown>).repo !== "string" ||
			typeof (grant as Record<string, unknown>).path !== "string" ||
			typeof (grant as Record<string, unknown>).team !== "string"
		) {
			throw new Error(`ACL fixture grants[${index}] must have string "repo", "path", and "team" fields`);
		}
	}

	const fixture = { teams, grants } as AclFixture;

	for (const grant of fixture.grants) {
		if (!(grant.team in fixture.teams)) {
			throw new Error(`ACL fixture references unknown team "${grant.team}" in grant for ${grant.repo}:${grant.path}`);
		}
	}

	return fixture;
}
```

Add a test to `platform/test/connectors/acl-fixture.test.ts` (in the `describe("parseAclFixture", ...)` block):

```typescript
it("throws when a team maps to something other than an array of strings", () => {
	expect(() =>
		parseAclFixture(`
teams:
  eng: alice
grants:
  - repo: acme/docs
    path: "auth/**"
    team: eng
`),
	).toThrow(/must be an array of user id strings/);
});

it("throws when grants is missing", () => {
	expect(() => parseAclFixture(`teams:\n  eng: [alice]\n`)).toThrow(/'grants' must be an array/);
});
```

Run `npm test -- connectors/acl-fixture` — expect all prior tests (7) plus these 2 new ones to pass (9 total).

- [x] **Fix 2: hoist ACL fixture parsing above the sync write in the CLI**

Reviewer found: `sync --acl <path>` currently calls `syncGithubRepo` (writes documents) BEFORE reading/parsing the ACL file — so a malformed fixture fails *after* content is already committed, contradicting the design spec's "fail fast at load time, before any writes." Edit `platform/src/cli.ts` — replace the `if (command === "sync")` block with:

```typescript
if (command === "sync") {
	const { flags } = parseArgs(rest);
	if (!flags.repo) throw new Error("sync requires --repo <owner/name>");
	const [owner, repo] = flags.repo.split("/");
	if (!owner || !repo) throw new Error(`--repo must be in the form owner/name, got "${flags.repo}"`);

	let fixture: AclFixture | undefined;
	if (flags.acl) {
		const yamlText = readFileSync(flags.acl, "utf8");
		fixture = parseAclFixture(yamlText);
	}

	const result = await syncGithubRepo(pool, DEMO_TENANT_ID, owner, repo, {
		pathPrefix: flags["path-prefix"],
	});
	console.log(`Synced ${result.synced} documents from ${flags.repo}`);

	if (fixture) {
		const aclResult = await applyAclFixture(pool, DEMO_TENANT_ID, fixture);
		console.log(`Granted ${aclResult.granted} new ACL entries, revoked ${aclResult.revoked} stale entries`);
		for (const warning of aclResult.warnings) console.warn(`Warning: ${warning}`);
	}
	return;
}
```

Add `AclFixture` to the existing `parseAclFixture, applyAclFixture` import line at the top of `cli.ts`:

```typescript
import { parseAclFixture, applyAclFixture, type AclFixture } from "./connectors/acl-fixture.js";
```

(This also wires in Fix 4's `revoked` field in the log line — see Fix 4 below, implement them together.)

- [x] **Fix 3: multi-member team test coverage**

Reviewer found: every applied fixture in the test suite has exactly one user per team, so nothing distinguishes correct per-user grant fan-out from a "grant everyone everything" bug. Edit `platform/test/connectors/e2e.test.ts` — change the fixture's `eng` team to two members and add a new test. In the `parseAclFixture(...)` call inside `beforeAll`, change:

```yaml
teams:
  eng: [alice]
  support: [bob]
```

to:

```yaml
teams:
  eng: [alice, carol]
  support: [bob]
```

Then add this test alongside the existing 5 (order doesn't matter, but place it near "alice sees the login guide..."):

```typescript
it("carol (second member added to eng) sees the login guide too — proves per-user fan-out, not a blanket grant", async () => {
	const results = await searchDocs(pool, tenantId, "carol", "deploy");
	expect(results.map((r) => r.path)).toEqual(["docs/auth/login.md"]);
});
```

Run `npm test -- connectors/e2e` — expect all prior tests (5) plus this new one to pass (6 total).

- [x] **Fix 4: real revocation — `applyAclFixture` becomes a diff-based reconcile, not append-only**

Reviewer found: re-running sync with a narrower ACL fixture (a grant removed) leaves the old `acl_entries` rows in place — access is never revoked. This must stay idempotent (re-applying the *same* fixture twice must still grant 0 new entries on the second run — Task 4's existing test already asserts this) while also correctly revoking entries that are no longer granted.

> **Corrected during execution.** The code below was originally specified with `repos` sourced only from `grantsByRepo.keys()` (i.e., only repos the *new* fixture's `grants` array mentions). The implementer caught a self-contradiction before finishing: a fixture with `grants: []` produces an empty `grantsByRepo`, so the reconcile loop never visits the previously-granted repo at all — meaning the revocation test this same fix adds (`expect(result.revoked).toBe(1)` after applying `grants: []`) could never pass against the code as originally specified. Verified independently at final re-review by running the original code against live Postgres: it produced `revoked: 0` where the test demands `1`. Fixed by reconciling the union of (repos referenced in the new fixture) ∪ (repos with existing `acl_entries` rows from a prior apply) — shown below, this is what actually shipped. Also adversarially verified at final re-review: tenant-scoped (no cross-tenant leakage), no bleed across repos whose names share a prefix (e.g. `acme/docs` vs `acme/docs-internal`), atomic (a mid-reconcile throw leaves ACL state unchanged), and idempotent (re-applying the same fixture twice still shows `granted: 0` on the second run). One accepted consequence: because a single fixture reconciles against *every* github-sourced repo in the tenant with existing entries (not just the repos it mentions), applying two different fixtures for two different repos in the same tenant means the second apply revokes the first's grants — this is the correct, narrowest semantics that satisfies the `grants: []` revocation requirement, but it means an ACL fixture is the complete ACL state for the tenant, not a per-repo overlay. Worth keeping in mind for a real (non-spike) version of this mechanism.

Edit `platform/src/connectors/acl-fixture.ts` — replace `applyAclFixture` with:

```typescript
export async function applyAclFixture(
	pool: Pool,
	tenantId: string,
	fixture: AclFixture,
): Promise<{ granted: number; revoked: number; warnings: string[] }> {
	const warnings: string[] = [];
	let granted = 0;
	let revoked = 0;

	await withServiceRole(pool, async (client) => {
		const grantsByRepo = new Map<string, AclGrant[]>();
		for (const grant of fixture.grants) {
			const list = grantsByRepo.get(grant.repo) ?? [];
			list.push(grant);
			grantsByRepo.set(grant.repo, list);
		}

		// Reconcile every repo that either (a) appears in the new fixture's grants, or
		// (b) currently has ACL entries from a prior apply — otherwise a repo dropped
		// entirely from the fixture (e.g. grants: []) would never get its stale grants
		// revoked, since it would never be visited below. This makes a single fixture
		// the authoritative ACL state for every github-sourced repo in the tenant, not
		// just the repos it mentions — a per-repo overlay would need a narrower scope.
		const repos = new Set<string>(grantsByRepo.keys());
		const existingRepoRows = await client.query<{ external_id: string }>(
			`SELECT DISTINCT d.external_id FROM acl_entries a
			 JOIN documents d ON d.id = a.document_id AND d.tenant_id = a.tenant_id
			 WHERE a.tenant_id = $1 AND a.principal_type = 'user' AND d.source = 'github'`,
			[tenantId],
		);
		for (const row of existingRepoRows.rows) {
			const separatorIndex = row.external_id.indexOf(":");
			if (separatorIndex > -1) repos.add(row.external_id.slice(0, separatorIndex));
		}

		for (const repo of repos) {
			const repoGrants = grantsByRepo.get(repo) ?? [];
			const prefix = `${repo}:`;
			const docsResult = await client.query<{ id: string; external_id: string }>(
				`SELECT id, external_id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2`,
				[tenantId, `${prefix}%`],
			);

			const desired = new Set<string>();
			for (const grant of repoGrants) {
				const matchedDocs = docsResult.rows.filter((row) =>
					matchesGlob(grant.path, row.external_id.slice(prefix.length)),
				);
				if (matchedDocs.length === 0) {
					warnings.push(`Grant for ${grant.repo}:${grant.path} (team "${grant.team}") matched no synced documents`);
					continue;
				}
				const users = fixture.teams[grant.team];
				for (const doc of matchedDocs) {
					for (const user of users) {
						desired.add(`${doc.id}:${user}`);
					}
				}
			}

			const existingResult = await client.query<{ document_id: string; principal_id: string }>(
				`SELECT document_id, principal_id FROM acl_entries
				 WHERE tenant_id = $1 AND principal_type = 'user'
				   AND document_id IN (SELECT id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2)`,
				[tenantId, `${prefix}%`],
			);
			const existing = new Set(existingResult.rows.map((row) => `${row.document_id}:${row.principal_id}`));

			for (const key of existing) {
				if (!desired.has(key)) {
					const documentId = key.slice(0, 36);
					const principalId = key.slice(37);
					await client.query(
						`DELETE FROM acl_entries WHERE tenant_id = $1 AND document_id = $2 AND principal_type = 'user' AND principal_id = $3`,
						[tenantId, documentId, principalId],
					);
					revoked++;
				}
			}

			for (const key of desired) {
				if (!existing.has(key)) {
					const documentId = key.slice(0, 36);
					const principalId = key.slice(37);
					await client.query(
						`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id) VALUES ($1, $2, 'user', $3)`,
						[tenantId, documentId, principalId],
					);
					granted++;
				}
			}
		}
	});

	return { granted, revoked, warnings };
}
```

Note: `key.slice(0, 36)`/`key.slice(37)` split on the document UUID's fixed 36-character length rather than `split(":")`, so a username could theoretically contain a colon without breaking the split (document UUIDs never contain colons; this is more robust than a naive split).

Add a regression test to `platform/test/connectors/acl-fixture.test.ts`, in the `describe("applyAclFixture", ...)` block, after the existing "is idempotent" test:

```typescript
it("revokes access when a grant is removed and the fixture is re-applied", async () => {
	const withGrant = parseAclFixture(`
teams:
  eng: [alice]
grants:
  - repo: acme/docs
    path: "auth/**"
    team: eng
`);
	await applyAclFixture(pool, tenantId, withGrant);

	const beforeRevoke = await withServiceRole(pool, (client) =>
		client.query("SELECT id FROM acl_entries WHERE tenant_id = $1 AND principal_id = 'alice'", [tenantId]).then((r) => r.rows),
	);
	expect(beforeRevoke.length).toBeGreaterThan(0);

	const withoutGrant = parseAclFixture(`
teams:
  eng: [alice]
grants: []
`);
	const result = await applyAclFixture(pool, tenantId, withoutGrant);
	expect(result.revoked).toBe(1);

	const afterRevoke = await withServiceRole(pool, (client) =>
		client.query("SELECT id FROM acl_entries WHERE tenant_id = $1 AND principal_id = 'alice'", [tenantId]).then((r) => r.rows),
	);
	expect(afterRevoke).toHaveLength(0);
});
```

This test only removes `alice`'s grant from the `acme/docs` repo scope — since it runs after the existing tests in the same `describe` block (which grant `alice` access to `auth/login.md` and leave `nonexistent/**` ungranted), it directly exercises revocation without needing a fresh tenant. Note this test relies on the `describe("applyAclFixture", ...)` block's existing `beforeAll`-seeded `tenantId`/`pool` — read the existing test file to confirm those variable names before writing this test literally, adjusting only if the actual names differ.

Run `npm test -- connectors/acl-fixture` — expect the original 7 tests (now 9 after Fix 1) plus this new one to pass (10 total), **and** re-confirm the existing "is idempotent — re-applying the same fixture grants nothing new" test still passes with `result.granted` at `0` (this new reconcile logic must not break that existing guarantee).

- [x] **Apply and verify all four fixes together**

```bash
cd platform
npm run migrate up  # no-op, no schema change in this fix wave, just confirming nothing pending
npm test
npm run check
```

Expected: full suite passes (46 tests: the prior 44, plus 2 new in Fix 1, minus none, plus 1 new in Fix 3, plus 1 new in Fix 4 = 44 + 2 + 1 + 1 = 48 — count precisely from your actual test run rather than trusting this arithmetic, and report the real number). Typecheck clean.

Also re-run the live smoke test once more end-to-end to confirm the CLI still works with the new revoked-count log line:

```bash
npm run cli -- sync --repo octocat/Spoon-Knife --acl fixtures/demo-acl.yaml
```

Expected: `Synced 1 documents from octocat/Spoon-Knife` then `Granted 0 new ACL entries, revoked 0 stale entries` (re-running against already-synced, already-granted state — 0 and 0 is the correct idempotent result, not a bug).

- [x] **Commit**

```bash
git add platform/src/connectors/acl-fixture.ts platform/src/cli.ts platform/test/connectors/acl-fixture.test.ts platform/test/connectors/e2e.test.ts
git commit -m "platform: validate ACL fixture shape, fix write ordering, add multi-user + revocation coverage"
```

---

## Self-Review Notes

- **Spec coverage:** GitHub connector (Task 2), sync writing into the existing schema (Task 3), YAML ACL fixture with both documented error paths — unknown team fails fast, zero-match warns (Task 4), full-text search under RLS (Tasks 1, 5), CLI tying it together with a live, tangible smoke test (Task 6), automated end-to-end regression proof (Task 7). All six "simplifications, and what real requires later" table rows from the spec are deliberately *not* built here — that's the point of the table, not a gap in this plan.
- **Type consistency:** `FetchedDoc`/`FetchRepoDocsOptions` (Task 2) are consumed unchanged by `syncGithubRepo` (Task 3). `AclFixture`/`AclGrant` (Task 4) are consumed unchanged by the CLI (Task 6) and the e2e test (Task 7). `SearchResult` (Task 5) is consumed unchanged by the CLI (Task 6). `DEMO_TENANT_ID` (Task 6) is never referenced by any test — tests always use their own `randomUUID()` tenant, per the Global Constraints.
- **No placeholders:** every step has literal, complete code; the "what real requires later" table lives in the spec, not as a vague note in this plan.
