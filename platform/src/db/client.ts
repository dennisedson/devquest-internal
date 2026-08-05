import { Pool, type PoolClient } from "pg";

export function createPool(connectionString: string): Pool {
	return new Pool({ connectionString });
}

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
