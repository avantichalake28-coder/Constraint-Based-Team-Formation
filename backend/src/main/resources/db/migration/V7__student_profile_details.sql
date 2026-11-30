-- =============================================================================
-- V7__student_profile_details.sql — Student Profile academic details
-- =============================================================================
-- V1–V6 are immutable. This migration is additive and nullable so historical
-- rows remain valid. `full_name` stays on the users table because it is account
-- identity data; the profile owns the editable academic fields.
--
-- 1. student_profiles.year — academic year (1–4), backfilled from semester.
-- 2. student_profiles.cgpa — decimal CGPA in the closed range 0.00–10.00.
-- 3. Schema version becomes 7.0.0.
-- =============================================================================

ALTER TABLE student_profiles
    ADD COLUMN year INT NULL AFTER semester,
    ADD COLUMN cgpa DECIMAL(4,2) NULL AFTER year;

-- `year = CEIL(semester / 2)` is the inverse of the existing semester model.
-- Clamp the derived value so a legacy semester outside 1–8 cannot violate the
-- new CHECK constraint.
UPDATE student_profiles
SET year = LEAST(4, GREATEST(1, CEIL(semester / 2)))
WHERE semester IS NOT NULL
  AND year IS NULL;

ALTER TABLE student_profiles
    ADD CONSTRAINT chk_student_profiles_year
        CHECK (year IS NULL OR year BETWEEN 1 AND 4),
    ADD CONSTRAINT chk_student_profiles_cgpa
        CHECK (cgpa IS NULL OR cgpa BETWEEN 0.00 AND 10.00);

-- -----------------------------------------------------------------------------
-- Schema version baseline
-- -----------------------------------------------------------------------------
INSERT INTO app_metadata (meta_key, meta_value)
VALUES ('schema_version', '7.0.0')
ON DUPLICATE KEY UPDATE meta_value = '7.0.0', updated_at = CURRENT_TIMESTAMP;
