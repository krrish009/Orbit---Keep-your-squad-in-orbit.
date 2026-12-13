CREATE TABLE pending_uploads (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 room uuid NOT NULL REFERENCES conversations ON DELETE CASCADE, metadata jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pending_age ON pending_uploads(created_at);
CREATE INDEX attachment_message ON attachments(message_id);
