export const shorthands = undefined;

export const up = (pgm) => {
	pgm.sql(`
		ALTER TABLE documents
		ADD COLUMN search_vector tsvector
		GENERATED ALWAYS AS (
			to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, ''))
		) STORED;
	`);
	pgm.createIndex("documents", "search_vector", { method: "gin", name: "documents_search_vector_idx" });
};

export const down = (pgm) => {
	pgm.dropIndex("documents", "search_vector", { name: "documents_search_vector_idx" });
	pgm.sql(`ALTER TABLE documents DROP COLUMN search_vector;`);
};
