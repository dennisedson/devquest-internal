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
