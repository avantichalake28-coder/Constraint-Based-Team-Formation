ALTER TABLE projects ADD minimum_cgpa DECIMAL(4,2) NULL, ADD gender_diversity BOOLEAN NOT NULL DEFAULT FALSE, ADD cohort_rules BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE projects SET cohort_rules=TRUE;
ALTER TABLE student_profiles ADD gender VARCHAR(40) NULL;
ALTER TABLE formation_input_snapshot_students ADD diversity_group VARCHAR(40) NULL;
UPDATE app_metadata SET meta_value='11.0.0' WHERE meta_key='schema_version';
