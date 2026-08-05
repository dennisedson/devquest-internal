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

	pgm.sql(`ALTER TABLE documents ENABLE ROW LEVEL SECURITY;`);
	pgm.sql(`ALTER TABLE documents FORCE ROW LEVEL SECURITY;`);
	pgm.sql(`
		CREATE POLICY documents_tenant_acl ON documents
			FOR SELECT
			USING (
				tenant_id = current_setting('app.current_tenant_id', true)::uuid
				AND EXISTS (
					SELECT 1 FROM acl_entries a
					WHERE a.document_id = documents.id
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
				AND EXISTS (
					SELECT 1 FROM acl_entries a
					WHERE a.document_id = embeddings.document_id
						AND a.principal_type = 'user'
						AND a.principal_id = current_setting('app.current_user_id', true)
				)
			);
	`);
};

export const down = (pgm) => {
	pgm.sql(`DROP POLICY IF EXISTS embeddings_tenant_acl ON embeddings;`);
	pgm.sql(`ALTER TABLE embeddings DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`DROP POLICY IF EXISTS documents_tenant_acl ON documents;`);
	pgm.sql(`ALTER TABLE documents DISABLE ROW LEVEL SECURITY;`);
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_app;`);
	pgm.sql(`REVOKE ALL ON documents, embeddings, acl_entries, tenants FROM devquest_service;`);
};
