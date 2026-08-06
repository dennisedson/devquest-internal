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
  eng: [alice, carol]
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

	it("carol (second member added to eng) sees the login guide too — proves per-user fan-out, not a blanket grant", async () => {
		const results = await searchDocs(pool, tenantId, "carol", "deploy");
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
