# DevQuest Platform Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the foundational infrastructure for the standalone DevQuest platform — repo scaffolding, an ACL-enforcing Postgres schema, the connector job queue, an auth client skeleton, a portable container build, CI, and the test framework standard — so every later subsystem (connectors, the ported persona/ranking engine, the web portal, the Slack bot) builds on the same base.

**Architecture:** A new `platform/` package inside this repo, isolated from the existing Notion-prototype code (`src/`, `installer/`). Postgres + pgvector is the single datastore; row-level security is the actual ACL enforcement mechanism (not application-code filtering) — this is the piece `product/BRIEF.md` calls the single hardest, non-negotiable requirement, so it gets a real integration test proving isolation, not just a schema. `pg-boss` reuses the same Postgres for job queuing (no Redis). WorkOS AuthKit is wired as a config/client skeleton only — full sign-in flows arrive with the web portal plan. Everything ships as a container from day one to prove the "managed host now, customer VPC later, no re-platform" deploy story from the spec.

**Tech Stack:** TypeScript/Node 22 (ESM), `pg` + `node-pg-migrate` + `pgvector` extension, `pg-boss`, `@workos-inc/node`, Vitest, Docker, GitHub Actions.

## Global Constraints

- Node >=22.0.0, npm >=10.9.2 (matches root `package.json` engines).
- TypeScript strict mode throughout; ESM (`"type": "module"`), imports use explicit `.js` extensions per `nodenext` resolution (matches existing `src/` convention).
- This repo has no eslint. `tsc --noEmit` is the lint/typecheck gate, in both pre-commit and CI — do not introduce a new linter as part of this plan.
- Postgres row-level security is the ACL enforcement mechanism. Never rely on application-code filtering alone for access control — RLS policies are the source of truth.
- Auth is WorkOS AuthKit: email/magic-link sign-in is always available; SSO/SAML/OIDC is layered on only when an org configures it. Phase 0 does not require SSO to already exist.
- LLM/embeddings (Claude for generation/ranking, Voyage AI for embeddings) are reserved for later plans — not used by any task here.
- The `embeddings.embedding` column is `vector(1024)`, matching Voyage's `voyage-3` model dimension. If a later plan changes the embedding model, this column type must change with it.
- Deploy target is containers, portable from managed hosting now to a customer VPC later — avoid platform-specific runtime APIs (no Cloudflare Workers bindings, no Vercel-only APIs).
- New code lives under `platform/`, kept separate from the existing Notion-prototype code in `src/`/`installer/`. Do not modify `src/`, `installer/`, or the root `package.json`'s dependencies in this plan (the root `package.json` is touched only in Task 11, to add the shared pre-commit hook).
- The two existing ad-hoc test scripts (`_dev/scripts/test-parser.ts`, `test-scoring.ts`) are Notion-`llms.txt`-specific (they assert every URL starts with `https://developers.notion.com/`) and are **not** migrated in this plan — they move to Vitest alongside their source files (`docs-parser.ts`, `query-docs.ts`, `persona.ts`) when those get ported to the multi-connector model in the Persona/ranking engine port plan. This plan establishes Vitest as the test runner standard via a fresh smoke test, not by porting those two scripts.

---

### Task 1: Scaffold the `platform/` package

**Files:**
- Create: `platform/package.json`
- Create: `platform/tsconfig.json`
- Create: `platform/tsconfig.build.json`
- Create: `platform/src/.gitkeep` (removed once Task 3 adds real source)
- Create: `platform/test/.gitkeep` (removed once Task 2 adds a real test)

**Interfaces:**
- Produces: the `platform/` directory, its `package.json` (name `devquest-platform`, `"type": "module"`), and the `check`/`build` npm scripts every later task's steps assume exist.

- [ ] **Step 1: Create the directory skeleton**

```bash
mkdir -p platform/src platform/test platform/migrations
touch platform/src/.gitkeep platform/test/.gitkeep
```

- [ ] **Step 2: Write `platform/package.json`**

```json
{
	"name": "devquest-platform",
	"version": "0.0.0",
	"private": true,
	"type": "module",
	"engines": {
		"node": ">=22.0.0",
		"npm": ">=10.9.2"
	},
	"scripts": {
		"build": "tsc -p tsconfig.build.json",
		"check": "tsc --noEmit -p tsconfig.json"
	},
	"dependencies": {},
	"devDependencies": {
		"@types/node": "^22.9.0",
		"typescript": "^5.8.0"
	}
}
```

- [ ] **Step 3: Write `platform/tsconfig.json` (the check/base config)**

```json
{
	"compilerOptions": {
		"target": "ES2022",
		"module": "nodenext",
		"moduleResolution": "nodenext",
		"strict": true,
		"esModuleInterop": true,
		"skipLibCheck": true,
		"forceConsistentCasingInFileNames": true,
		"resolveJsonModule": true,
		"noEmit": true
	},
	"include": ["src/**/*", "test/**/*"]
}
```

- [ ] **Step 4: Write `platform/tsconfig.build.json` (the emit config, extends the base)**

```json
{
	"extends": "./tsconfig.json",
	"compilerOptions": {
		"outDir": "./dist",
		"rootDir": "./src",
		"noEmit": false
	},
	"include": ["src/**/*"]
}
```

- [ ] **Step 5: Install and verify**

```bash
cd platform && npm install
```

Expected: installs cleanly, creates `platform/package-lock.json` and `platform/node_modules/`.

```bash
npm run check
```

Expected: **fails** with `error TS18003: No inputs were found in config file` — the `include` globs (`src/**/*`, `test/**/*`) match nothing yet, since `src/` and `test/` contain only `.gitkeep` placeholders. This is expected and correct at this stage; do not add placeholder `.ts` files to work around it. Task 2 adds the first real file under `test/` and Task 3 adds the first real file under `src/` — `npm run check` starts passing meaningfully once those land, and neither task's brief expects it to pass before then.

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/tsconfig.json platform/tsconfig.build.json platform/src/.gitkeep platform/test/.gitkeep
git commit -m "platform: scaffold TypeScript package"
```

---

### Task 2: Vitest test framework + smoke test

**Files:**
- Modify: `platform/package.json` (add `vitest` devDependency, `test`/`test:watch` scripts)
- Create: `platform/vitest.config.ts`
- Create: `platform/test/smoke.test.ts`
- Delete: `platform/test/.gitkeep`

**Interfaces:**
- Produces: `npm test` (single run) and `npm run test:watch` in `platform/`, which every later task's test steps rely on.

- [ ] **Step 1: Add Vitest**

```bash
cd platform && npm install --save-dev vitest@^2.1.9
```

- [ ] **Step 2: Write `platform/vitest.config.ts`**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		include: ["test/**/*.test.ts"],
	},
});
```

- [ ] **Step 3: Add npm scripts**

Edit `platform/package.json` `scripts` to:

```json
{
	"build": "tsc -p tsconfig.build.json",
	"check": "tsc --noEmit -p tsconfig.json",
	"test": "vitest run",
	"test:watch": "vitest"
}
```

- [ ] **Step 4: Write the failing smoke test**

Delete `platform/test/.gitkeep` and create `platform/test/smoke.test.ts`:

```typescript
import { describe, it, expect } from "vitest";

describe("vitest pipeline", () => {
	it("runs and asserts", () => {
		expect(2 + 2).toBe(5);
	});
});
```

- [ ] **Step 5: Run it and confirm it fails**

```bash
npm test
```

Expected: FAIL — `expected 5 to be 4` (or similar assertion mismatch on the `2 + 2` check).

- [ ] **Step 6: Fix the assertion**

```typescript
import { describe, it, expect } from "vitest";

describe("vitest pipeline", () => {
	it("runs and asserts", () => {
		expect(2 + 2).toBe(4);
	});
});
```

- [ ] **Step 7: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — 1 test passed.

- [ ] **Step 8: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/vitest.config.ts platform/test/smoke.test.ts
git rm platform/test/.gitkeep
git commit -m "platform: add Vitest as the test runner"
```

---

### Task 3: Local Postgres (docker-compose) + environment config module

**Files:**
- Create: `platform/docker-compose.yml`
- Create: `platform/.env.example`
- Create: `platform/src/config/env.ts`
- Create: `platform/test/config/env.test.ts`
- Modify: `.gitignore` (repo root — negate `.env.*` for `.env.example` files)
- Delete: `platform/src/.gitkeep`

**Interfaces:**
- Produces: `loadEnv(): AppEnv` from `platform/src/config/env.ts`, where `AppEnv = { databaseUrl: string; workosApiKey: string; workosClientId: string }`. Throws `Error("Missing required environment variable: <NAME>")` when any is unset. Every later task that needs configuration imports this.
- Produces: a running local Postgres (with the `pgvector/pgvector:pg16` image) reachable at the `DATABASE_URL` in `.env.example`.

- [ ] **Step 1: Fix `.gitignore` so `.env.example` files aren't ignored**

The root `.gitignore` has `.env.*`, which would also match `platform/.env.example`. Add a negation. Edit `/Users/dennisedson/AI/claude-cowork/DevProjects/notionDocsChooseYourOwnAdventure/.gitignore`, after the `.env.*` line:

```
node_modules/
dist/
.env
.env.*
!**/.env.example
```

- [ ] **Step 2: Write `platform/docker-compose.yml`**

```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: devquest
      POSTGRES_PASSWORD: devquest
      POSTGRES_DB: devquest
    ports:
      - "5432:5432"
    volumes:
      - devquest_pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U devquest"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  devquest_pg_data:
```

- [ ] **Step 3: Write `platform/.env.example`**

```
DATABASE_URL=postgres://devquest:devquest@localhost:5432/devquest
WORKOS_API_KEY=
WORKOS_CLIENT_ID=
```

Copy it to a real local `.env` (gitignored):

```bash
cd platform && cp .env.example .env
```

Fill in `WORKOS_API_KEY`/`WORKOS_CLIENT_ID` with test values later (Task 8's tests use fake values and don't need a real WorkOS account).

- [ ] **Step 4: Start local Postgres**

```bash
docker compose up -d postgres
```

Expected: container starts; `docker compose ps` shows `postgres` as `healthy` within ~10s.

- [ ] **Step 5: Add `dotenv` and write the failing test**

```bash
npm install dotenv@^16.4.7
```

Delete `platform/src/.gitkeep`. Create `platform/test/config/env.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadEnv } from "../../src/config/env.js";

describe("loadEnv", () => {
	const originalEnv = { ...process.env };

	beforeEach(() => {
		process.env.DATABASE_URL = "postgres://devquest:devquest@localhost:5432/devquest";
		process.env.WORKOS_API_KEY = "sk_test_123";
		process.env.WORKOS_CLIENT_ID = "client_test_123";
	});

	afterEach(() => {
		process.env = { ...originalEnv };
	});

	it("returns all required values when set", () => {
		expect(loadEnv()).toEqual({
			databaseUrl: "postgres://devquest:devquest@localhost:5432/devquest",
			workosApiKey: "sk_test_123",
			workosClientId: "client_test_123",
		});
	});

	it("throws a clear error when a required value is missing", () => {
		delete process.env.WORKOS_API_KEY;
		expect(() => loadEnv()).toThrow("Missing required environment variable: WORKOS_API_KEY");
	});
});
```

- [ ] **Step 6: Run it and confirm it fails**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../../src/config/env.js'`.

- [ ] **Step 7: Implement `platform/src/config/env.ts`**

```typescript
export interface AppEnv {
	databaseUrl: string;
	workosApiKey: string;
	workosClientId: string;
}

function required(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}
	return value;
}

export function loadEnv(): AppEnv {
	return {
		databaseUrl: required("DATABASE_URL"),
		workosApiKey: required("WORKOS_API_KEY"),
		workosClientId: required("WORKOS_CLIENT_ID"),
	};
}
```

- [ ] **Step 8: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — 3 tests passed (the Task 2 smoke test + these 2).

- [ ] **Step 9: Commit**

```bash
git add .gitignore platform/docker-compose.yml platform/.env.example platform/package.json platform/package-lock.json platform/src/config/env.ts platform/test/config/env.test.ts
git rm platform/src/.gitkeep
git commit -m "platform: local Postgres via docker-compose + env config loader"
```

---

### Task 4: Postgres client module

**Files:**
- Create: `platform/src/db/client.ts`
- Create: `platform/test/db/client.test.ts`

**Interfaces:**
- Consumes: `DATABASE_URL` (from the running Postgres started in Task 3).
- Produces: `createPool(connectionString: string): Pool` (re-exported `pg.Pool`), `withUserContext<T>(pool, {tenantId, userId}, fn): Promise<T>`, `withServiceRole<T>(pool, fn): Promise<T>` from `platform/src/db/client.ts`. `withUserContext`/`withServiceRole` require the `devquest_app`/`devquest_service` Postgres roles created in Task 6 — this task's test only exercises `createPool`; the context helpers get their real behavioral test in Task 6's RLS test.

- [ ] **Step 1: Add `pg`**

```bash
cd platform && npm install pg@^8.13.1
npm install --save-dev @types/pg@^8.11.10
```

- [ ] **Step 2: Write the failing test**

Create `platform/test/db/client.test.ts`:

```typescript
import { describe, it, expect, afterAll } from "vitest";
import { createPool } from "../../src/db/client.js";

describe("db client", () => {
	const pool = createPool(process.env.DATABASE_URL!);

	afterAll(async () => {
		await pool.end();
	});

	it("connects and runs a query", async () => {
		const result = await pool.query("SELECT 1 AS value");
		expect(result.rows[0].value).toBe(1);
	});
});
```

- [ ] **Step 3: Run it and confirm it fails**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../../src/db/client.js'`.

- [ ] **Step 4: Implement `platform/src/db/client.ts`**

```typescript
import { Pool, type PoolClient } from "pg";

export function createPool(connectionString: string): Pool {
	return new Pool({ connectionString });
}

export async function withUserContext<T>(
	pool: Pool,
	context: { tenantId: string; userId: string },
	fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		await client.query("SET LOCAL ROLE devquest_app");
		await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [context.tenantId]);
		await client.query("SELECT set_config('app.current_user_id', $1, true)", [context.userId]);
		const result = await fn(client);
		await client.query("COMMIT");
		return result;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}

export async function withServiceRole<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		await client.query("SET LOCAL ROLE devquest_service");
		const result = await fn(client);
		await client.query("COMMIT");
		return result;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}
```

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — all prior tests plus this one.

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/src/db/client.ts platform/test/db/client.test.ts
git commit -m "platform: Postgres connection pool + RLS context helpers"
```

---

### Task 5: Initial schema migration (tenants, documents, embeddings, acl_entries)

**Files:**
- Create: `platform/migrations/1735776000000_initial-schema.js`
- Create: `platform/test/db/schema.test.ts`

**Interfaces:**
- Consumes: `createPool` from Task 4; the running Postgres from Task 3.
- Produces: tables `tenants`, `documents`, `embeddings`, `acl_entries` (schema below), applied via `npm run migrate up`. Later tasks (6, 7) write rows into these tables.

Schema:
- `tenants(id uuid pk, name text, created_at timestamptz)`
- `documents(id uuid pk, tenant_id uuid fk→tenants, source text, external_id text, title text, content text, url text, created_at, updated_at)`, unique on `(tenant_id, source, external_id)`
- `embeddings(document_id uuid pk fk→documents, tenant_id uuid fk→tenants, embedding vector(1024), model text, created_at)`
- `acl_entries(id uuid pk, tenant_id uuid fk→tenants, document_id uuid fk→documents, principal_type text check in ('user','group'), principal_id text, created_at)`, indexed on `document_id` and on `(tenant_id, principal_type, principal_id)`

- [ ] **Step 1: Add `node-pg-migrate`**

```bash
cd platform && npm install --save-dev node-pg-migrate@^7.9.1
```

Add the `migrate` script to `platform/package.json`:

```json
"migrate": "node-pg-migrate"
```

- [ ] **Step 2: Write the migration**

Create `platform/migrations/1735776000000_initial-schema.js`. This project uses ESM (`"type": "module"` in `package.json`), so migration files use `export const up`/`export const down`, not `exports.up`:

```javascript
export const shorthands = undefined;

export const up = (pgm) => {
	pgm.createExtension("vector", { ifNotExists: true });

	pgm.createTable("tenants", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		name: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});

	pgm.createTable("documents", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		source: { type: "text", notNull: true },
		external_id: { type: "text", notNull: true },
		title: { type: "text", notNull: true },
		content: { type: "text", notNull: true },
		url: { type: "text" },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
		updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});
	pgm.addConstraint("documents", "documents_tenant_source_external_unique", {
		unique: ["tenant_id", "source", "external_id"],
	});

	pgm.createTable("embeddings", {
		document_id: { type: "uuid", primaryKey: true, references: "documents", onDelete: "CASCADE" },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		embedding: { type: "vector(1024)", notNull: true },
		model: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});

	pgm.createTable("acl_entries", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		document_id: { type: "uuid", notNull: true, references: "documents", onDelete: "CASCADE" },
		principal_type: { type: "text", notNull: true, check: "principal_type IN ('user', 'group')" },
		principal_id: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});
	pgm.createIndex("acl_entries", ["document_id"]);
	pgm.createIndex("acl_entries", ["tenant_id", "principal_type", "principal_id"]);
};

export const down = (pgm) => {
	pgm.dropTable("acl_entries");
	pgm.dropTable("embeddings");
	pgm.dropTable("documents");
	pgm.dropTable("tenants");
};
```

- [ ] **Step 3: Apply it**

```bash
npm run migrate up
```

Expected: output ending in `migrations applied: 1735776000000_initial-schema`. Confirm with:

```bash
docker compose exec postgres psql -U devquest -c '\dt'
```

Expected: lists `tenants`, `documents`, `embeddings`, `acl_entries` (plus node-pg-migrate's own `pgmigrations` tracking table).

- [ ] **Step 4: Write the failing test**

Create `platform/test/db/schema.test.ts`:

```typescript
import { describe, it, expect, afterAll } from "vitest";
import { createPool } from "../../src/db/client.js";

describe("initial schema", () => {
	const pool = createPool(process.env.DATABASE_URL!);

	afterAll(async () => {
		await pool.end();
	});

	it("creates the expected tables", async () => {
		const result = await pool.query<{ table_name: string }>(
			`SELECT table_name FROM information_schema.tables
			 WHERE table_schema = 'public' AND table_name IN ('tenants', 'documents', 'embeddings', 'acl_entries')
			 ORDER BY table_name`,
		);
		expect(result.rows.map((r) => r.table_name)).toEqual(["acl_entries", "documents", "embeddings", "tenants"]);
	});

	it("enforces the tenant/source/external_id uniqueness constraint", async () => {
		const client = await pool.connect();
		try {
			const tenant = await client.query("INSERT INTO tenants (name) VALUES ('Constraint Test Tenant') RETURNING id");
			const tenantId = tenant.rows[0].id;
			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'dup', 'First', 'content')`,
				[tenantId],
			);
			await expect(
				client.query(
					`INSERT INTO documents (tenant_id, source, external_id, title, content)
					 VALUES ($1, 'github', 'dup', 'Second', 'content')`,
					[tenantId],
				),
			).rejects.toThrow(/duplicate key/);
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		} finally {
			client.release();
		}
	});
});
```

This test would already have failed before Step 3 (no tables), so run it now to confirm it passes against the just-applied schema:

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — all prior tests plus these 2.

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/migrations/1735776000000_initial-schema.js platform/test/db/schema.test.ts
git commit -m "platform: initial Postgres schema (tenants, documents, embeddings, acl_entries)"
```

---

### Task 6: Row-level security — the ACL enforcement mechanism

> **Revised after review (round 1).** An independent adversarial review of the first version of this task found two Critical defects in the SQL below (not in any implementer's work — in this plan's own original migration text): the ACL `EXISTS` check never verified that the ACL grant itself belonged to the same tenant as the document (a cross-tenant privilege-escalation path), and `acl_entries`/`tenants` had no RLS policy of their own (a silent cross-tenant metadata leak). Both are fixed in the migration below. Three further hardening items from that review are also folded in: an empty-string `principal_id`/`current_user_id` can no longer act as a wildcard match, `withUserContext` now rejects empty `tenantId`/`userId` before ever reaching Postgres, and the `embeddings` policy now has real positive/negative test coverage (previously only `documents` was tested).
>
> **Revised after review (round 2).** The round-1 fix for `documents_tenant_acl` anchored its ACL check to `documents.tenant_id` — the authoritative column — but the round-1 fix for `embeddings_tenant_acl` anchored to `embeddings.tenant_id`, a denormalized copy with no schema constraint tying it to the document's real tenant. A second independent review reproduced a live leak: an embedding row stamped with the wrong `tenant_id`, paired with a matching mis-tenanted ACL row, granted a cross-tenant read of that embedding vector (though not the document's own text, which `documents_tenant_acl` still protected). Fixed below by joining through `documents` in the `embeddings_tenant_acl` `EXISTS` clause, so the check is anchored to the document's authoritative tenant rather than trusting `embeddings.tenant_id` on its own. A regression test for this specific mis-tenanted-embedding scenario is included.

**Files:**
- Create: `platform/migrations/1735776060000_row-level-security.js`
- Create: `platform/test/db/rls.test.ts`
- Modify: `platform/src/db/client.ts` (add an input-validation guard to `withUserContext`)

**Interfaces:**
- Consumes: `withUserContext`/`withServiceRole` from Task 4, the schema from Task 5.
- Produces: Postgres roles `devquest_app` (subject to RLS, `SELECT`-only) and `devquest_service` (bypasses RLS, full read/write — used by connectors), plus `SELECT`-only RLS policies on `documents`, `embeddings`, `acl_entries`, and `tenants`, each requiring a matching `tenant_id` — and, for `documents`/`embeddings`, an `acl_entries` row for the querying user that itself belongs to that same tenant. This is the piece the spec calls non-negotiable — the tests in this task are the proof it actually works, not just that the policy SQL runs without error.

Note on scope: policies here resolve `principal_type = 'user'` ACL entries directly. `'group'` entries are stored (the column check already allows them) but group-membership resolution needs an IdP-sourced membership table that doesn't exist until a real connector lands — that's explicitly out of scope for this task; group ACLs are inert until then, never silently granted.

Note for a future production-deployment task (not this plan): the local dev Postgres user (`devquest`, from `platform/docker-compose.yml`) is a superuser with `BYPASSRLS`, and `SET LOCAL ROLE` is voluntary and reversible within a transaction (`RESET ROLE`/`SET ROLE devquest` restores superuser). This means the RLS model here depends on the application never issuing a raw, unscoped query and never being vulnerable to SQL injection in a `withUserContext`-wrapped query. Production must connect as a dedicated non-superuser login role with no path back to a bypass role — a structural fix, not a discipline rule. Tracked here so it isn't lost; not actionable until a production connection-config task exists.

**This role-hardening fix is necessary but not sufficient.** A separate, independent gap: `app.current_tenant_id`/`app.current_user_id` are unreserved custom Postgres GUCs, so *any* role — including a fully hardened, non-superuser, non-bypass `devquest_app` connection — can rewrite them mid-transaction via `set_config`/`SET LOCAL`, and the RLS policies have no way to distinguish a legitimate `withUserContext` call from code that reassigns the context after the fact. Not exploitable today (no HTTP surface or untrusted input reaches a `withUserContext`-wrapped query yet), but it must be closed before connectors, the web portal, or the Slack bot introduce one — role hardening alone does not close it. Structural options for whichever future task adds the first untrusted input path: a `SECURITY DEFINER` context-setting function that validates the caller before accepting new context values, or binding identity to the connection role itself rather than a session GUC. Tracked here so it isn't lost, same as the role-hardening item above.

- [ ] **Step 1: Write the migration**

Create `platform/migrations/1735776060000_row-level-security.js`:

```javascript
export const shorthands = undefined;

export const up = (pgm) => {
	pgm.sql(`
		DO $$
		BEGIN
			IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'devquest_app') THEN
				CREATE ROLE devquest_app NOLOGIN;
			END IF;
			IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'devquest_service') THEN
				CREATE ROLE devquest_service NOLOGIN BYPASSRLS;
			END IF;
		END
		$$;
	`);

	pgm.sql(`GRANT devquest_app TO CURRENT_USER;`);
	pgm.sql(`GRANT devquest_service TO CURRENT_USER;`);

	pgm.sql(`GRANT SELECT ON documents, embeddings, acl_entries, tenants TO devquest_app;`);
	pgm.sql(`GRANT SELECT, INSERT, UPDATE, DELETE ON documents, embeddings, acl_entries, tenants TO devquest_service;`);

	pgm.addConstraint("acl_entries", "acl_entries_principal_id_not_empty", {
		check: "length(principal_id) > 0",
	});

	pgm.sql(`ALTER TABLE documents ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE documents FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY documents_tenant_acl ON documents
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND current_setting('app.current_user_id', true) <> ''
				AND EXISTS (
					SELECT 1 FROM acl_entries a
					WHERE a.document_id = documents.id
						AND a.tenant_id = documents.tenant_id
						AND a.principal_type = 'user'
						AND a.principal_id = current_setting('app.current_user_id', true)
				)
			);
	`);

	pgm.sql(`ALTER TABLE embeddings ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE embeddings FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY embeddings_tenant_acl ON embeddings
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND current_setting('app.current_user_id', true) <> ''
				AND EXISTS (
					SELECT 1 FROM documents d
					JOIN acl_entries a ON a.document_id = d.id AND a.tenant_id = d.tenant_id
					WHERE d.id = embeddings.document_id
						AND d.tenant_id = embeddings.tenant_id
						AND a.principal_type = 'user'
						AND a.principal_id = current_setting('app.current_user_id', true)
				)
			);
	`);

	pgm.sql(`ALTER TABLE acl_entries ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE acl_entries FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY acl_entries_tenant ON acl_entries
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND principal_type = 'user'
				AND principal_id = current_setting('app.current_user_id', true)
			);
	`);

	pgm.sql(`ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE tenants FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY tenants_self ON tenants
			FOR SELECT
			USING (id = current_setting('app.current_tenant_id', true)::uuid);
	`);
};

export const down = (pgm) => {
	pgm.sql(`DROP POLICY IF EXISTS tenants_self ON tenants;`);
	pgm.sql(`ALTER TABLE tenants DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS acl_entries_tenant ON acl_entries;`);
	pgm.sql(`ALTER TABLE acl_entries DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS embeddings_tenant_acl ON embeddings;`);
	pgm.sql(`ALTER TABLE embeddings DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS documents_tenant_acl ON documents;`);
	pgm.sql(`ALTER TABLE documents DISABLE ROW LEVEL SECURITY;`);
	pgm.dropConstraint("acl_entries", "acl_entries_principal_id_not_empty", { ifExists: true });
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_app;`);
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_service;`);
};
```

- [ ] **Step 2: Apply it**

```bash
cd platform && npm run migrate up
```

Expected: output ending in a `pgmigrations` insert for `1735776060000_row-level-security`.

- [ ] **Step 3: Add the input-validation guard to `withUserContext`**

Edit `platform/src/db/client.ts` — add a guard as the first line of `withUserContext`'s body (everything else in the function is unchanged from Task 4):

```typescript
export async function withUserContext<T>(
	pool: Pool,
	context: { tenantId: string; userId: string },
	fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
	if (!context.tenantId || !context.userId) {
		throw new Error("withUserContext requires non-empty tenantId and userId");
	}
	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		await client.query("SET LOCAL ROLE devquest_app");
		await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [context.tenantId]);
		await client.query("SELECT set_config('app.current_user_id', $1, true)", [context.userId]);
		const result = await fn(client);
		await client.query("COMMIT");
		return result;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}
```

- [ ] **Step 4: Write the failing tests**

Create `platform/test/db/rls.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withUserContext, withServiceRole } from "../../src/db/client.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("row-level security", () => {
	const tenantId = randomUUID();
	const otherTenantId = randomUUID();
	const authorizedUserId = "user-a";
	const unauthorizedUserId = "user-b";
	let visibleDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant A'), ($2, 'Tenant B')", [
				tenantId,
				otherTenantId,
			]);

			const visible = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-visible', 'Visible Doc', 'content') RETURNING id`,
				[tenantId],
			);
			visibleDocId = visible.rows[0].id;

			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-hidden', 'Hidden Doc', 'content')`,
				[tenantId],
			);

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3)`,
				[tenantId, visibleDocId, authorizedUserId],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id IN ($1, $2)", [tenantId, otherTenantId]);
		});
	});

	it("returns only documents the user has an ACL entry for", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: authorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).toEqual([visibleDocId]);
	});

	it("hides all documents from a user with no ACL entry", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: unauthorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("never leaks another tenant's documents, even with a matching principal_id", async () => {
		const rows = await withUserContext(pool, { tenantId: otherTenantId, userId: authorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("devquest_service bypasses RLS for ingestion writes", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client.query("SELECT id FROM documents WHERE tenant_id = $1", [tenantId]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(2);
	});
});

describe("row-level security — cross-tenant ACL and metadata isolation", () => {
	const tenantA = randomUUID();
	const tenantB = randomUUID();
	const mallory = "mallory";
	let docInTenantA: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant A2'), ($2, 'Tenant B2')", [
				tenantA,
				tenantB,
			]);

			const doc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-cross-tenant', 'Cross Tenant Doc', 'content') RETURNING id`,
				[tenantA],
			);
			docInTenantA = doc.rows[0].id;

			// A buggy/malicious ACL row: written under Tenant B, naming Tenant A's document.
			// Regression coverage for the cross-tenant escalation the review found.
			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3)`,
				[tenantB, docInTenantA, mallory],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id IN ($1, $2)", [tenantA, tenantB]);
		});
	});

	it("a cross-tenant ACL row does not grant access to another tenant's document", async () => {
		const rows = await withUserContext(pool, { tenantId: tenantA, userId: mallory }, (client) =>
			client.query("SELECT id FROM documents WHERE id = $1", [docInTenantA]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("devquest_app cannot read another tenant's acl_entries rows directly", async () => {
		const rows = await withUserContext(pool, { tenantId: tenantA, userId: mallory }, (client) =>
			client.query("SELECT id FROM acl_entries WHERE tenant_id = $1", [tenantB]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("devquest_app cannot read another tenant's row from tenants directly", async () => {
		const rows = await withUserContext(pool, { tenantId: tenantA, userId: mallory }, (client) =>
			client.query("SELECT id FROM tenants WHERE id = $1", [tenantB]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("devquest_app can read its own tenant's row from tenants", async () => {
		const rows = await withUserContext(pool, { tenantId: tenantA, userId: mallory }, (client) =>
			client.query("SELECT id FROM tenants WHERE id = $1", [tenantA]).then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).toEqual([tenantA]);
	});
});

describe("row-level security — embeddings policy", () => {
	const tenantId = randomUUID();
	const authorizedUserId = "embed-user-a";
	const unauthorizedUserId = "embed-user-b";
	let visibleDocId: string;
	const fakeEmbedding = `[${Array(1024).fill(0).join(",")}]`;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Embed')", [tenantId]);

			const doc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-embed', 'Embed Doc', 'content') RETURNING id`,
				[tenantId],
			);
			visibleDocId = doc.rows[0].id;

			await client.query(
				`INSERT INTO embeddings (document_id, tenant_id, embedding, model)
				 VALUES ($1, $2, $3, 'test-model')`,
				[visibleDocId, tenantId, fakeEmbedding],
			);

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3)`,
				[tenantId, visibleDocId, authorizedUserId],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		});
	});

	it("returns the embedding to a user with an ACL entry for its document", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: authorizedUserId }, (client) =>
			client.query("SELECT document_id FROM embeddings").then((r) => r.rows),
		);
		expect(rows.map((r) => r.document_id)).toEqual([visibleDocId]);
	});

	it("hides the embedding from a user with no ACL entry", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: unauthorizedUserId }, (client) =>
			client.query("SELECT document_id FROM embeddings").then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});
});

describe("row-level security — embeddings denormalized-tenant regression", () => {
	const realTenantId = randomUUID();
	const mismatchedTenantId = randomUUID();
	const mallory = "mallory-embed";
	let docId: string;
	const fakeEmbedding = `[${Array(1024).fill(0).join(",")}]`;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Real Tenant'), ($2, 'Mismatched Tenant')", [
				realTenantId,
				mismatchedTenantId,
			]);

			const doc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-mismatch', 'Mismatch Doc', 'content') RETURNING id`,
				[realTenantId],
			);
			docId = doc.rows[0].id;

			// Simulates a connector bug: the embedding row is stamped with the
			// wrong tenant_id (mismatchedTenantId), disagreeing with the
			// document's real tenant (realTenantId). Regression coverage for
			// the leak the fix-round-1 re-review found: the policy must not
			// trust embeddings.tenant_id on its own.
			await client.query(
				`INSERT INTO embeddings (document_id, tenant_id, embedding, model)
				 VALUES ($1, $2, $3, 'test-model')`,
				[docId, mismatchedTenantId, fakeEmbedding],
			);

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3)`,
				[mismatchedTenantId, docId, mallory],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id IN ($1, $2)", [realTenantId, mismatchedTenantId]);
		});
	});

	it("denies the embedding when its tenant_id disagrees with its document's real tenant", async () => {
		const rows = await withUserContext(pool, { tenantId: mismatchedTenantId, userId: mallory }, (client) =>
			client.query("SELECT document_id FROM embeddings WHERE document_id = $1", [docId]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});
});

describe("withUserContext input validation", () => {
	it("rejects an empty userId", async () => {
		await expect(
			withUserContext(pool, { tenantId: randomUUID(), userId: "" }, (client) => client.query("SELECT 1")),
		).rejects.toThrow(/non-empty tenantId and userId/);
	});

	it("rejects an empty tenantId", async () => {
		await expect(
			withUserContext(pool, { tenantId: "", userId: "someone" }, (client) => client.query("SELECT 1")),
		).rejects.toThrow(/non-empty tenantId and userId/);
	});
});

afterAll(async () => {
	await pool.end();
});
```

- [ ] **Step 5: Run it and confirm it fails**

Since the migration from Step 2 already applied, verify the tests are meaningful rather than checking for a bare "role does not exist" failure: temporarily weaken both `documents_tenant_acl` and `embeddings_tenant_acl` by commenting out their `AND EXISTS (...)` clauses (leaving only the tenant + non-empty-user checks), re-run `npm run migrate down && npm run migrate up` with the weakened policies, and confirm the ACL-dependent tests fail — specifically: "hides all documents from a user with no ACL entry", "hides the embedding from a user with no ACL entry", and "a cross-tenant ACL row does not grant access to another tenant's document" (this last one should now *pass* undesirably once the ACL join is gone entirely, which itself demonstrates why the `a.tenant_id = documents.tenant_id` clause matters — note this in your report). Then revert both policies to the exact SQL above and re-migrate:

```bash
npm run migrate down
npm run migrate up
npm test
```

Expected after revert: PASS — all tests, including all new RLS/validation tests.

- [ ] **Step 6: Commit**

```bash
git add platform/migrations/1735776060000_row-level-security.js platform/test/db/rls.test.ts platform/src/db/client.ts
git commit -m "platform: row-level security for ACL-enforced document access"
```

---

### Task 7: pg-boss connector job queue

**Files:**
- Create: `platform/src/queue/boss.ts`
- Create: `platform/test/queue/boss.test.ts`

**Interfaces:**
- Consumes: `DATABASE_URL`.
- Produces: `createBoss(connectionString: string): Promise<PgBoss>`, `PING_QUEUE: string`, `interface PingJob { sentAt: string }` from `platform/src/queue/boss.ts`. Later connector tasks define their own queues the same way (`createBoss` + `boss.createQueue(name)` + `boss.work(name, handler)`).

- [ ] **Step 1: Add `pg-boss`**

```bash
cd platform && npm install pg-boss@^10.1.5
```

- [ ] **Step 2: Write the failing test**

Create `platform/test/queue/boss.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { createBoss, PING_QUEUE, type PingJob } from "../../src/queue/boss.js";

describe("pg-boss queue", () => {
	it(
		"processes a queued job",
		async () => {
			const boss = await createBoss(process.env.DATABASE_URL!);
			try {
				const received: PingJob[] = [];
				await boss.createQueue(PING_QUEUE);
				await boss.work<PingJob>(PING_QUEUE, async ([job]) => {
					received.push(job.data);
				});
				await boss.send(PING_QUEUE, { sentAt: "1970-01-01T00:00:00.000Z" });

				await new Promise<void>((resolve, reject) => {
					const timeout = setTimeout(() => reject(new Error("job did not process in time")), 10000);
					const interval = setInterval(() => {
						if (received.length > 0) {
							clearTimeout(timeout);
							clearInterval(interval);
							resolve();
						}
					}, 200);
				});

				expect(received).toEqual([{ sentAt: "1970-01-01T00:00:00.000Z" }]);
			} finally {
				await boss.stop({ graceful: false });
			}
		},
		15000,
	);
});
```

- [ ] **Step 3: Run it and confirm it fails**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../../src/queue/boss.js'`.

- [ ] **Step 4: Implement `platform/src/queue/boss.ts`**

```typescript
import PgBoss from "pg-boss";

export const PING_QUEUE = "ping";

export interface PingJob {
	sentAt: string;
}

export async function createBoss(connectionString: string): Promise<PgBoss> {
	const boss = new PgBoss(connectionString);
	boss.on("error", (error) => console.error("pg-boss error:", error));
	await boss.start();
	return boss;
}
```

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — all prior tests plus this one (may take a few seconds due to the polling wait).

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/src/queue/boss.ts platform/test/queue/boss.test.ts
git commit -m "platform: pg-boss job queue for connector sync"
```

---

### Task 8: WorkOS AuthKit client skeleton

**Files:**
- Create: `platform/src/auth/workos.ts`
- Create: `platform/test/auth/workos.test.ts`

**Interfaces:**
- Consumes: `loadEnv` from Task 3.
- Produces: `createWorkOSClient(): WorkOS` from `platform/src/auth/workos.ts`. This is a config/client skeleton only — no sign-in routes or session handling yet; those arrive with the web portal plan and will import this client rather than constructing their own.

- [ ] **Step 1: Add `@workos-inc/node`**

```bash
cd platform && npm install @workos-inc/node@^7.30.0
```

- [ ] **Step 2: Write the failing test**

Create `platform/test/auth/workos.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createWorkOSClient } from "../../src/auth/workos.js";

describe("createWorkOSClient", () => {
	const originalEnv = { ...process.env };

	beforeEach(() => {
		process.env.DATABASE_URL = "postgres://devquest:devquest@localhost:5432/devquest";
		process.env.WORKOS_API_KEY = "sk_test_123";
		process.env.WORKOS_CLIENT_ID = "client_test_123";
	});

	afterEach(() => {
		process.env = { ...originalEnv };
	});

	it("constructs a client without throwing when env is configured", () => {
		expect(() => createWorkOSClient()).not.toThrow();
	});

	it("propagates the missing-env error from loadEnv", () => {
		delete process.env.WORKOS_CLIENT_ID;
		expect(() => createWorkOSClient()).toThrow("Missing required environment variable: WORKOS_CLIENT_ID");
	});
});
```

- [ ] **Step 3: Run it and confirm it fails**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../../src/auth/workos.js'`.

- [ ] **Step 4: Implement `platform/src/auth/workos.ts`**

```typescript
import { WorkOS } from "@workos-inc/node";
import { loadEnv } from "../config/env.js";

export function createWorkOSClient(): WorkOS {
	const env = loadEnv();
	return new WorkOS(env.workosApiKey, { clientId: env.workosClientId });
}
```

- [ ] **Step 5: Run it and confirm it passes**

```bash
npm test
```

Expected: PASS — all prior tests plus these 2.

- [ ] **Step 6: Commit**

```bash
git add platform/package.json platform/package-lock.json platform/src/auth/workos.ts platform/test/auth/workos.test.ts
git commit -m "platform: WorkOS AuthKit client skeleton"
```

---

### Task 9: Container build — prove the "no re-platform" deploy story

> **Revised after review.** Task review found the Dockerfile's `COPY . .` with no `.dockerignore` pulls `node_modules`, `.env`, `dist`, `test`, and `.git` into the build-stage image layer — the shipped runtime image is unaffected (it only receives `dist/` via `COPY --from=build`), but the build-stage layer itself is a latent risk once real secrets exist, and it's a well-established anti-pattern to skip. A `.dockerignore` step is added below, ahead of writing the Dockerfile.

**Files:**
- Create: `platform/src/index.ts`
- Create: `platform/.dockerignore`
- Create: `platform/Dockerfile`
- Modify: `platform/docker-compose.yml` (add the `app` service)

**Interfaces:**
- Consumes: `loadEnv`, `createPool` from earlier tasks.
- Produces: a container image that starts, connects to Postgres, logs success, and exits 0 — the seed of the future API server entrypoint (later plans replace the body with a real HTTP server, keeping the same `platform/src/index.ts` file).

- [ ] **Step 1: Write `platform/src/index.ts`**

```typescript
import { config } from "dotenv";
config();

import { loadEnv } from "./config/env.js";
import { createPool } from "./db/client.js";

async function main() {
	const env = loadEnv();
	const pool = createPool(env.databaseUrl);
	try {
		await pool.query("SELECT 1");
		console.log("DevQuest platform foundation: database connection OK");
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error("Startup check failed:", error);
	process.exit(1);
});
```

- [ ] **Step 2: Verify it runs locally**

```bash
cd platform && npm run build
node dist/index.js
```

Expected: prints `DevQuest platform foundation: database connection OK` and exits 0 (requires local Postgres from Task 3 running and `platform/.env` populated).

- [ ] **Step 3: Write `platform/.dockerignore`**

```
node_modules
dist
test
.env
.env.*
.git
*.md
```

- [ ] **Step 4: Write `platform/Dockerfile`**

```dockerfile
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
CMD ["node", "dist/index.js"]
```

- [ ] **Step 5: Add the `app` service to `platform/docker-compose.yml`**

```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: devquest
      POSTGRES_PASSWORD: devquest
      POSTGRES_DB: devquest
    ports:
      - "5432:5432"
    volumes:
      - devquest_pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U devquest"]
      interval: 5s
      timeout: 5s
      retries: 5

  app:
    build: .
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      DATABASE_URL: postgres://devquest:devquest@postgres:5432/devquest
      WORKOS_API_KEY: sk_test_placeholder
      WORKOS_CLIENT_ID: client_test_placeholder

volumes:
  devquest_pg_data:
```

- [ ] **Step 6: Build and run the container**

```bash
docker compose build app
docker compose run --rm app
```

Expected: prints `DevQuest platform foundation: database connection OK` and the run exits 0.

- [ ] **Step 7: Commit**

```bash
git add platform/src/index.ts platform/.dockerignore platform/Dockerfile platform/docker-compose.yml
git commit -m "platform: containerized entrypoint proving portable deploy"
```

---

### Task 10: GitHub Actions CI

> **Revised before execution.** The original Step 2 pushed a throwaway branch to `origin` and opened a PR just to confirm the workflow runs green on GitHub — a shared-state action (push + PR) that shouldn't happen without explicit confirmation, especially since this whole plan already executes inside its own dedicated branch that will go through its own review/merge flow later. The user confirmed: skip remote verification for now. Step 2 below instead verifies the workflow structurally and by running each of its commands locally — the same commands CI will run — so a genuine GitHub Actions run isn't exercised until this branch is eventually pushed/PR'd (handled later, with its own confirmation, via finishing-a-development-branch).

**Files:**
- Create: `.github/workflows/ci.yml` (repo root)

**Interfaces:**
- Consumes: `platform/package.json` scripts (`check`, `migrate`, `test`), `platform/Dockerfile`.
- Produces: a CI check named `test` that runs on every push/PR — this is the exact status-check name Task 12's branch protection rule requires.

- [ ] **Step 1: Write `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: platform
    services:
      postgres:
        image: pgvector/pgvector:pg16
        env:
          POSTGRES_USER: devquest
          POSTGRES_PASSWORD: devquest
          POSTGRES_DB: devquest
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U devquest"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    env:
      DATABASE_URL: postgres://devquest:devquest@localhost:5432/devquest
      WORKOS_API_KEY: sk_test_ci
      WORKOS_CLIENT_ID: client_test_ci
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: "npm"
          cache-dependency-path: platform/package-lock.json
      - run: npm ci
      - run: npm run check
      - run: npm run migrate up
      - run: npm test
      - run: docker build -t devquest-platform .
```

- [ ] **Step 2: Verify the workflow locally (no push/PR)**

Do NOT push a branch or open a PR for this. Instead, verify two things locally:

1. **YAML is well-formed** — parse it with Node's `js-yaml` if available, or with Python's `yaml.safe_load` (either is typically available; use whichever is present), and confirm it parses without error and the `jobs.test.steps` list has 7 entries (2 `uses:` + 5 `run:`).
2. **Every `run:` command in the workflow actually works**, run from `platform/` with the same env vars the workflow sets (`DATABASE_URL`, `WORKOS_API_KEY=sk_test_ci`, `WORKOS_CLIENT_ID=client_test_ci`), against the local Postgres from earlier tasks:

```bash
cd platform
export DATABASE_URL=postgres://devquest:devquest@localhost:5432/devquest
export WORKOS_API_KEY=sk_test_ci
export WORKOS_CLIENT_ID=client_test_ci
npm ci
npm run check
npm run migrate up
npm test
docker build -t devquest-platform .
```

Expected: every command succeeds (the `migrate up` step is idempotent if already applied). This proves the workflow's command sequence is correct without requiring a real GitHub Actions run — that happens naturally once this branch is eventually pushed/PR'd.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add GitHub Actions workflow for platform/"
```

---

### Task 11: Pre-commit hook (typecheck, local + fast)

**Files:**
- Modify: `/Users/dennisedson/AI/claude-cowork/DevProjects/notionDocsChooseYourOwnAdventure/package.json` (root — add `husky` devDependency, `prepare` script)
- Create: `.husky/pre-commit` (repo root)

**Interfaces:**
- Produces: a git `pre-commit` hook that runs `platform`'s `check` script (`tsc --noEmit`) before every commit. Deliberately typecheck-only, not the full test suite — the spec calls for a fast local gate, with the full suite (including the Postgres-backed tests) enforced in CI (Task 10), not on every local commit.

- [ ] **Step 1: Install husky at the repo root**

```bash
cd /Users/dennisedson/AI/claude-cowork/DevProjects/notionDocsChooseYourOwnAdventure
npm install --save-dev husky@^9.1.7
npx husky init
```

Expected: adds `"prepare": "husky"` to the root `package.json` and creates `.husky/pre-commit` with a default `npm test` body.

- [ ] **Step 2: Replace the hook body**

Edit `.husky/pre-commit` to:

```sh
cd platform && npm run check
```

- [ ] **Step 3: Verify it catches a type error**

Introduce a deliberate type error to confirm the hook fires:

```bash
echo 'const x: number = "not a number";' >> platform/src/index.ts
sh .husky/pre-commit
```

Expected: FAIL — `tsc` reports `Type 'string' is not assignable to type 'number'`.

- [ ] **Step 4: Revert the deliberate error and confirm it passes**

```bash
git checkout -- platform/src/index.ts
sh .husky/pre-commit
```

Expected: PASS — exits 0, no output.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .husky/pre-commit
git commit -m "chore: add pre-commit typecheck hook for platform/"
```

---

### Task 12: Branch protection on `main`

> **Completed as a follow-up, 2026-08-05.** Deferred at execution time (see history below), then completed once the branch implementing Tasks 1-11 was merged to local `main`, local `main` was pushed to `origin/main` (confirming the `test` workflow existed there first — otherwise the same deadlock would have recurred), and branch protection was applied and verified: `gh api repos/dennisedson/devquest-internal/branches/main/protection --jq '.required_status_checks.contexts'` → `["test"]`.
>
> **Original deferral reasoning:** The user was asked for confirmation per Step 1 and flagged a real sequencing problem: the `test` CI check this rule requires only existed in the feature branch that implements this whole plan — it hadn't reached `main` yet. Turning on branch protection at that point would have blocked merging *this branch itself* (and anything else) to `main`, since GitHub would wait indefinitely on a required check that couldn't run until the workflow was already on `main`.

**Files:** none (GitHub repository setting, not a file in the repo)

**Interfaces:**
- Consumes: the `test` status check name from Task 10's CI workflow.

This changes a shared GitHub repository setting that affects every future push to `main` — **confirm with the user before running this**, per the standing rule that actions visible to others or affecting shared state need explicit confirmation, even inside an approved plan.

- [x] **Step 1: Confirm scope with the user**

State plainly what this does (blocks direct pushes to `main`; requires the `test` CI check to pass before merging) and get explicit go-ahead before running Step 2.

- [x] **Step 2: Apply branch protection**

```bash
gh api \
  --method PUT \
  repos/:owner/:repo/branches/main/protection \
  -H "Accept: application/vnd.github+json" \
  --input - <<'EOF'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["test"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "required_approving_review_count": 0
  },
  "restrictions": null
}
EOF
```

- [x] **Step 3: Verify**

```bash
gh api repos/:owner/:repo/branches/main/protection --jq '.required_status_checks.contexts'
```

Expected: `["test"]`. Confirmed 2026-08-05.

---

## Final Review Fixes

The final whole-branch review (after all 12 tasks above) independently re-attacked the RLS security model and found it holds against both prior fixes, but surfaced one further finding plus two smaller cross-task gaps. Two of the three are already applied above (the `acl_entries_tenant` policy fix in Task 6's Step 1, and the production-hardening note correction in Task 6's Interfaces section). This section covers the third, plus the regression test for the policy fix.

- [ ] **Fix A: Add a regression test for the `acl_entries_tenant` intra-tenant fix**

Add to `platform/test/db/rls.test.ts`, in a new `describe` block:

```typescript
describe("row-level security — acl_entries intra-tenant isolation", () => {
	const tenantId = randomUUID();
	const alice = "alice";
	const bob = "bob";
	let aliceDocId: string;
	let bobDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Intra')", [tenantId]);

			const aliceDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-alice', 'Alice Doc', 'content') RETURNING id`,
				[tenantId],
			);
			aliceDocId = aliceDoc.rows[0].id;

			const bobDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-bob', 'Bob Doc', 'content') RETURNING id`,
				[tenantId],
			);
			bobDocId = bobDoc.rows[0].id;

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3), ($1, $4, 'user', $5)`,
				[tenantId, aliceDocId, alice, bobDocId, bob],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		});
	});

	it("a user cannot see another user's acl_entries rows within the same tenant", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: alice }, (client) =>
			client.query("SELECT document_id, principal_id FROM acl_entries").then((r) => r.rows),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ document_id: aliceDocId, principal_id: alice });
	});
});
```

- [ ] **Fix B: Wire `.env` loading into the test runner**

Edit `platform/vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		include: ["test/**/*.test.ts"],
		setupFiles: ["dotenv/config"],
	},
});
```

This makes `npm test` work standalone for anyone who followed Task 3's `cp .env.example .env` setup step, without requiring `DATABASE_URL`/`WORKOS_API_KEY`/`WORKOS_CLIENT_ID` to already be exported in the shell. CI is unaffected (it sets these as job-level `env:` vars, which `dotenv/config` doesn't override — `dotenv` never overwrites an already-set `process.env` value by default).

- [ ] **Apply and verify**

```bash
cd platform
npm run migrate down
npm run migrate up
npm test
```

Expected: all tests pass, including the new intra-tenant isolation test. Then confirm `npm test` also works with no env vars pre-exported in the shell (only `platform/.env` populated), proving Fix B closes the documented-but-broken workflow.

- [ ] **Commit**

```bash
git add platform/migrations/1735776060000_row-level-security.js platform/test/db/rls.test.ts platform/vitest.config.ts docs/superpowers/plans/2026-08-04-devquest-platform-foundation.md
git commit -m "platform: close acl_entries intra-tenant leak, wire dotenv into test runner"
```

---

## Self-Review Notes

- **Spec coverage:** repo scaffolding (Task 1), test framework (Task 2), Postgres+pgvector schema (Task 5), row-level security as the real ACL mechanism (Task 6, with the explicit non-goal of resolving `group` principals noted), pg-boss job queue (Task 7), WorkOS AuthKit skeleton (Task 8, with the Phase 0 magic-link-first decision reflected in "no SSO required to construct the client"), container deploy portability (Task 9), CI (Task 10), pre-commit typecheck gate (Task 11), branch protection (Task 12). Connectors, the ported persona/ranking engine, the web portal, the Slack bot, and full sign-in flows are explicitly out of scope — each is its own later plan per the brainstorming scope decomposition.
- **Type consistency:** `AppEnv` (Task 3) is consumed as-is by Task 8's `createWorkOSClient`; `createPool`/`withUserContext`/`withServiceRole` signatures introduced in Task 4 are used unchanged in Tasks 5, 6, and 9's `index.ts`; `PING_QUEUE`/`PingJob` from Task 7 aren't referenced outside their own task (no drift risk).
- **No placeholders:** every step has literal code, commands, and expected output; the one deliberately deferred item (migrating `test-parser.ts`/`test-scoring.ts`) is called out by name in Global Constraints with a reason, not left vague.
