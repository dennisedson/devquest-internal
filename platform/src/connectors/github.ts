export interface FetchedDoc {
	path: string;
	content: string;
	url: string;
}

export interface FetchRepoDocsOptions {
	pathPrefix?: string;
}

export async function fetchRepoDocs(
	owner: string,
	repo: string,
	options: FetchRepoDocsOptions = {},
): Promise<FetchedDoc[]> {
	const pathPrefix = options.pathPrefix ?? "docs";

	const repoInfoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
	if (!repoInfoRes.ok) {
		throw new Error(`GitHub repo not found or inaccessible: ${owner}/${repo} (status ${repoInfoRes.status})`);
	}
	const repoInfo = (await repoInfoRes.json()) as { default_branch: string };
	const branch = repoInfo.default_branch;

	const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
	if (!treeRes.ok) {
		throw new Error(`GitHub tree fetch failed for ${owner}/${repo}@${branch} (status ${treeRes.status})`);
	}
	const tree = (await treeRes.json()) as { tree: Array<{ path: string; type: string }> };

	const matchingPaths = tree.tree
		.filter((entry) => entry.type === "blob")
		.map((entry) => entry.path)
		.filter((path) => path === "README.md" || (path.startsWith(`${pathPrefix}/`) && path.endsWith(".md")));

	const docs: FetchedDoc[] = [];
	for (const path of matchingPaths) {
		const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
		const rawRes = await fetch(rawUrl);
		if (!rawRes.ok) {
			console.error(`Skipping ${path}: fetch failed (status ${rawRes.status})`);
			continue;
		}
		docs.push({
			path,
			content: await rawRes.text(),
			url: `https://github.com/${owner}/${repo}/blob/${branch}/${path}`,
		});
	}
	return docs;
}
