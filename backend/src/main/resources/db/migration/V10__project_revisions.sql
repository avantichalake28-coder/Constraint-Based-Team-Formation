ALTER TABLE projects
    ADD COLUMN previous_project_id BIGINT NULL,
    ADD CONSTRAINT uk_project_revision UNIQUE (previous_project_id),
    ADD CONSTRAINT fk_project_revision_parent FOREIGN KEY (previous_project_id) REFERENCES projects(id) ON DELETE SET NULL;

UPDATE app_metadata SET meta_value='10.0.0' WHERE meta_key='schema_version';
