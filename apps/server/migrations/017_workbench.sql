CREATE UNIQUE INDEX board_room ON whiteboards(conversation_id);
ALTER TABLE tasks ADD COLUMN room uuid REFERENCES conversations ON DELETE CASCADE;
ALTER TABLE scheduled_events ADD COLUMN creator uuid REFERENCES users ON DELETE CASCADE;
CREATE INDEX plan_room ON scheduled_events(conversation_id,starts_at);
CREATE INDEX task_owner ON tasks(owner_id, room);
