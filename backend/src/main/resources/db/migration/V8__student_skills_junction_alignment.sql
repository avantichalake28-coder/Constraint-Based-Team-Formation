-- =============================================================================
-- V8__student_skills_junction_alignment.sql — Student Skills Junction Alignment
-- =============================================================================
-- Aligns student_skills table to explicitly link student_id, skill_id, and
-- proficiency (BEGINNER, INTERMEDIATE, ADVANCED).
-- =============================================================================

ALTER TABLE student_skills
    ADD COLUMN student_id BIGINT NULL AFTER id,
    ADD COLUMN proficiency VARCHAR(20) NOT NULL DEFAULT 'BEGINNER' AFTER skill_id;

-- Backfill student_id from student_profiles for existing rows
UPDATE student_skills ss
JOIN student_profiles sp ON ss.profile_id = sp.id
SET ss.student_id = sp.user_id
WHERE ss.student_id IS NULL;

-- Backfill proficiency from legacy proficiency_level
UPDATE student_skills
SET proficiency = CASE
    WHEN proficiency_level <= 2 THEN 'BEGINNER'
    WHEN proficiency_level <= 4 THEN 'INTERMEDIATE'
    ELSE 'ADVANCED'
END
WHERE proficiency_level IS NOT NULL;

ALTER TABLE student_skills
    MODIFY COLUMN student_id BIGINT NOT NULL,
    MODIFY COLUMN profile_id BIGINT NULL,
    MODIFY COLUMN proficiency_level INT NULL,
    ADD CONSTRAINT fk_student_skills_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
    ADD CONSTRAINT chk_student_skills_proficiency_enum CHECK (proficiency IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    ADD CONSTRAINT uk_student_skills_student_skill UNIQUE (student_id, skill_id);

CREATE INDEX idx_student_skills_student_id ON student_skills (student_id);

-- -----------------------------------------------------------------------------
-- Schema version baseline
-- -----------------------------------------------------------------------------
INSERT INTO app_metadata (meta_key, meta_value)
VALUES ('schema_version', '8.0.0')
ON DUPLICATE KEY UPDATE meta_value = '8.0.0', updated_at = CURRENT_TIMESTAMP;
