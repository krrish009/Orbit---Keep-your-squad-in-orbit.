ALTER TABLE worlds ADD COLUMN shared jsonb NOT NULL DEFAULT '{}';
ALTER TABLE user_progress ADD COLUMN style text NOT NULL DEFAULT 'Comet';
CREATE TABLE capsules (
 id uuid PRIMARY KEY, room uuid NOT NULL, author uuid NOT NULL, body text NOT NULL, due timestamptz NOT NULL,
 FOREIGN KEY(room,author) REFERENCES conversation_members(conversation_id,user_id) ON DELETE CASCADE
);
CREATE INDEX capsule_due ON capsules(due);
