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
