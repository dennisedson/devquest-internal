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
});
