ALTER TABLE calls DROP CONSTRAINT calls_mode_check;
ALTER TABLE calls ADD CONSTRAINT calls_mode_check CHECK(mode IN ('voice','video','stage'));
ALTER TABLE calls ADD COLUMN mood text NOT NULL DEFAULT 'Default';
ALTER TABLE call_participants ADD COLUMN speaker boolean NOT NULL DEFAULT false;
CREATE TABLE live_polls(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),call_id uuid NOT NULL REFERENCES calls ON DELETE CASCADE,
 question text NOT NULL,options jsonb NOT NULL,created_at timestamptz DEFAULT now(),closed boolean DEFAULT false);
CREATE UNIQUE INDEX active_poll ON live_polls(call_id) WHERE NOT closed;
CREATE TABLE live_votes(poll_id uuid REFERENCES live_polls ON DELETE CASCADE,user_id uuid REFERENCES users ON DELETE CASCADE,choice int NOT NULL,PRIMARY KEY(poll_id,user_id));
