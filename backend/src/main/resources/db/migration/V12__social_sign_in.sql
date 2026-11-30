CREATE TABLE social_identities (
    provider VARCHAR(10) NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    user_id BIGINT NOT NULL,
    PRIMARY KEY (provider, subject_hash),
    UNIQUE (provider, user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE social_challenges (
    token_hash CHAR(64) PRIMARY KEY,
    provider VARCHAR(10) NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    email VARCHAR(150) NOT NULL,
    action VARCHAR(12) NOT NULL,
    expires_at TIMESTAMP NOT NULL
);
CREATE INDEX idx_social_expiry ON social_challenges(expires_at);
UPDATE app_metadata SET meta_value='12.0.0' WHERE meta_key='schema_version';
