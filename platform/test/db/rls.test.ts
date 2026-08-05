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

afterAll(async () => {
	await pool.end();
});
