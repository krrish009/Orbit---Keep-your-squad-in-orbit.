ALTER TABLE calls
 ADD COLUMN starter uuid REFERENCES users ON DELETE SET NULL,
 ADD COLUMN mode text NOT NULL DEFAULT 'voice' CHECK(mode IN ('voice','video')),
 ADD COLUMN answered_at timestamptz,
 ADD COLUMN outcome text CHECK(outcome IN ('ended','missed','declined','cancelled'));
CREATE UNIQUE INDEX one_active_call ON calls(conversation_id) WHERE ended_at IS NULL;
CREATE INDEX calls_recent ON calls(conversation_id,started_at DESC);
ALTER TABLE call_participants ALTER COLUMN joined_at DROP DEFAULT,
 ADD COLUMN declined_at timestamptz,
 ADD COLUMN seen_at timestamptz;
CREATE INDEX participant_calls ON call_participants(user_id,call_id);
