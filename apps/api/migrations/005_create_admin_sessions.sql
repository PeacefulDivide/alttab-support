CREATE TABLE admin_sessions (
    token_hash text PRIMARY KEY,
    admin_user_id bigint NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE INDEX admin_sessions_admin_user_id_idx ON admin_sessions (admin_user_id);