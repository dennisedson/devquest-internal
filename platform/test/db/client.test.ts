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
