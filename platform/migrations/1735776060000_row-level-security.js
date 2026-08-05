export const shorthands = undefined;

export const up = (pgm) => {
	pgm.sql(`
		DO $$
		BEGIN
			IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'devquest_app') THEN
				CREATE ROLE devquest_app NOLOGIN;
			END IF;
			IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'devquest_service') THEN
				CREATE ROLE devquest_service NOLOGIN BYPASSRLS;
			END IF;
		END
		$$;
	`);

	pgm.sql(`GRANT devquest_app TO CURRENT_USER;`);
	pgm.sql(`GRANT devquest_service TO CURRENT_USER;`);

	pgm.sql(`GRANT SELECT ON documents, embeddings, acl_entries, tenants TO devquest_app;`);
	pgm.sql(`GRANT SELECT, INSERT, UPDATE, DELETE ON documents, embeddings, acl_entries, tenants TO devquest_service;`);

	pgm.addConstraint("acl_entries", "acl_entries_principal_id_not_empty", {
		check: "length(principal_id) > 0",
	});

	pgm.sql(`ALTER TABLE documents ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE documents FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY documents_tenant_acl ON documents
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND current_setting('app.current_user_id', true) <> ''
				AND EXISTS (
					SELECT 1 FROM acl_entries a
					WHERE a.document_id = documents.id
						AND a.tenant_id = documents.tenant_id
						AND a.principal_type = 'user'
						AND a.principal_id = current_setting('app.current_user_id', true)
				)
			);
	`);

	pgm.sql(`ALTER TABLE embeddings ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE embeddings FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY embeddings_tenant_acl ON embeddings
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND current_setting('app.current_user_id', true) <> ''
				AND EXISTS (
					SELECT 1 FROM documents d
					JOIN acl_entries a ON a.document_id = d.id AND a.tenant_id = d.tenant_id
					WHERE d.id = embeddings.document_id
						AND d.tenant_id = embeddings.tenant_id
						AND a.principal_type = 'user'
						AND a.principal_id = current_setting('app.current_user_id', true)
				)
			);
	`);

	pgm.sql(`ALTER TABLE acl_entries ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE acl_entries FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY acl_entries_tenant ON acl_entries
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND principal_type = 'user'
				AND principal_id = current_setting('app.current_user_id', true)
			);
	`);

	pgm.sql(`ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE tenants FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY tenants_self ON tenants
			FOR SELECT
			USING (id = current_setting('app.current_tenant_id', true)::uuid);
	`);
};

export const down = (pgm) => {
	pgm.sql(`DROP POLICY IF EXISTS tenants_self ON tenants;`);
	pgm.sql(`ALTER TABLE tenants DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS acl_entries_tenant ON acl_entries;`);
	pgm.sql(`ALTER TABLE acl_entries DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS embeddings_tenant_acl ON embeddings;`);
	pgm.sql(`ALTER TABLE embeddings DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS documents_tenant_acl ON documents;`);
	pgm.sql(`ALTER TABLE documents DISABLE ROW LEVEL SECURITY;`);
	pgm.dropConstraint("acl_entries", "acl_entries_principal_id_not_empty", { ifExists: true });
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_app;`);
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_service;`);
};
