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
