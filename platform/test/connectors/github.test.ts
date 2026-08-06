import { describe, it, expect, afterEach } from "vitest";
import { vi } from "vitest";
import { fetchRepoDocs } from "../../src/connectors/github.js";
import { mockGithubApi } from "../fixtures/github-api-mock.js";

describe("fetchRepoDocs", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("fetches README and matching docs/ files, skipping non-matching paths", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [
				{ path: "README.md", type: "blob" },
				{ path: "docs/guide.md", type: "blob" },
				{ path: "docs/image.png", type: "blob" },
				{ path: "src/index.ts", type: "blob" },
			],
			files: {
				"README.md": "# Widgets\nWelcome.",
				"docs/guide.md": "# Guide\nHow to use widgets.",
			},
		});

		const docs = await fetchRepoDocs("acme", "widgets");

		expect(docs.map((d) => d.path).sort()).toEqual(["README.md", "docs/guide.md"]);
		expect(docs.find((d) => d.path === "README.md")?.content).toBe("# Widgets\nWelcome.");
		expect(docs.find((d) => d.path === "README.md")?.url).toBe(
			"https://github.com/acme/widgets/blob/main/README.md",
		);
	});

	it("throws a clear error when the repo doesn't exist", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ ok: false, status: 404 }) as Response),
		);

		await expect(fetchRepoDocs("nobody", "nothing")).rejects.toThrow(/GitHub repo not found/);
	});

	it("skips a file that fails to fetch instead of failing the whole sync", async () => {
		mockGithubApi({
			owner: "acme",
			repo: "widgets",
			defaultBranch: "main",
			tree: [
				{ path: "README.md", type: "blob" },
				{ path: "docs/broken.md", type: "blob" },
			],
			files: {
				"README.md": "# Widgets",
				// "docs/broken.md" intentionally omitted — mock returns 404 for it
			},
		});

		const docs = await fetchRepoDocs("acme", "widgets");

		expect(docs.map((d) => d.path)).toEqual(["README.md"]);
	});
});
