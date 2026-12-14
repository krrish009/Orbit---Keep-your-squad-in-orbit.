ALTER TABLE reports ADD COLUMN message_id uuid REFERENCES messages ON DELETE SET NULL;
ALTER TABLE moderation_events ADD COLUMN reviewer uuid REFERENCES users ON DELETE SET NULL;
CREATE UNIQUE INDEX report_once ON reports(reporter,message_id);
CREATE INDEX pending_reports ON reports(status,created_at);
