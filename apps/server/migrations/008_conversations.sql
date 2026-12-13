ALTER TABLE conversations ADD COLUMN dm_key text UNIQUE;
ALTER TABLE messages ADD COLUMN seq bigserial UNIQUE, ADD COLUMN edited_at timestamptz, ADD COLUMN deleted_at timestamptz, ADD COLUMN reply_id uuid REFERENCES messages ON DELETE SET NULL;
CREATE INDEX message_page ON messages(conversation_id,seq DESC);
CREATE INDEX inbox_membership ON conversation_members(user_id,conversation_id);
