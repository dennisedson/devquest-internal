import { vi } from "vitest";

export interface GithubApiFixture {
	owner: string;
	repo: string;
	defaultBranch: string;
	tree: Array<{ path: string; type: string }>;
	files: Record<string, string>;
}

export function mockGithubApi(fixture: GithubApiFixture): void {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			if (url === `https://api.github.com/repos/${fixture.owner}/${fixture.repo}`) {
				return jsonResponse({ default_branch: fixture.defaultBranch });
			}
			if (
				url ===
				`https://api.github.com/repos/${fixture.owner}/${fixture.repo}/git/trees/${fixture.defaultBranch}?recursive=1`
			) {
				return jsonResponse({ tree: fixture.tree });
			}
			const rawPrefix = `https://raw.githubusercontent.com/${fixture.owner}/${fixture.repo}/${fixture.defaultBranch}/`;
			if (url.startsWith(rawPrefix)) {
				const path = url.slice(rawPrefix.length);
				const content = fixture.files[path];
				if (content === undefined) {
					return textResponse(404, "Not Found");
				}
				return textResponse(200, content);
			}
			throw new Error(`Unmocked fetch URL in test: ${url}`);
		}),
	);
}

function jsonResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		json: async () => body,
		text: async () => JSON.stringify(body),
	} as Response;
}

function textResponse(status: number, body: string): Response {
	return {
		ok: status >= 200 && status < 300,
		status,
		text: async () => body,
		json: async () => JSON.parse(body),
	} as Response;
}
