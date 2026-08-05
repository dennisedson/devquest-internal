export const shorthands = undefined;

export const up = (pgm) => {
	pgm.createExtension("vector", { ifNotExists: true });

	pgm.createTable("tenants", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		name: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});

	pgm.createTable("documents", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		source: { type: "text", notNull: true },
		external_id: { type: "text", notNull: true },
		title: { type: "text", notNull: true },
		content: { type: "text", notNull: true },
		url: { type: "text" },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
		updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});
	pgm.addConstraint("documents", "documents_tenant_source_external_unique", {
		unique: ["tenant_id", "source", "external_id"],
	});

	pgm.createTable("embeddings", {
		document_id: { type: "uuid", primaryKey: true, references: "documents", onDelete: "CASCADE" },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		embedding: { type: "vector(1024)", notNull: true },
		model: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});

	pgm.createTable("acl_entries", {
		id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
		tenant_id: { type: "uuid", notNull: true, references: "tenants", onDelete: "CASCADE" },
		document_id: { type: "uuid", notNull: true, references: "documents", onDelete: "CASCADE" },
		principal_type: { type: "text", notNull: true, check: "principal_type IN ('user', 'group')" },
		principal_id: { type: "text", notNull: true },
		created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
	});
	pgm.createIndex("acl_entries", ["document_id"]);
	pgm.createIndex("acl_entries", ["tenant_id", "principal_type", "principal_id"]);
};

export const down = (pgm) => {
	pgm.dropTable("acl_entries");
	pgm.dropTable("embeddings");
	pgm.dropTable("documents");
	pgm.dropTable("tenants");
};
