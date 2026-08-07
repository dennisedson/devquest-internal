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
