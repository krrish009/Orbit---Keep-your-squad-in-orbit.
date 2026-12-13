CREATE TABLE push_devices(endpoint text PRIMARY KEY,user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, keys_json jsonb NOT NULL);
CREATE INDEX push_by_user ON push_devices(user_id);
