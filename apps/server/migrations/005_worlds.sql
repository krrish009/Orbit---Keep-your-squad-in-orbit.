CREATE TABLE worlds (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid UNIQUE NOT NULL REFERENCES conversations ON DELETE CASCADE,scene text NOT NULL);
CREATE TABLE world_objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),world_id uuid NOT NULL REFERENCES worlds ON DELETE CASCADE,kind text NOT NULL,state jsonb NOT NULL);
CREATE TABLE playlists (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),world_id uuid NOT NULL REFERENCES worlds ON DELETE CASCADE,title text NOT NULL);
CREATE TABLE playlist_tracks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),playlist_id uuid NOT NULL REFERENCES playlists ON DELETE CASCADE,uri text NOT NULL,position int NOT NULL,UNIQUE(playlist_id,position));
CREATE TABLE whiteboards (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,content jsonb NOT NULL,revision bigint DEFAULT 0);
CREATE TABLE tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,title text NOT NULL,due_at timestamptz,done boolean DEFAULT false);
CREATE TABLE scheduled_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,title text NOT NULL,starts_at timestamptz NOT NULL);
CREATE TABLE reports (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reporter uuid REFERENCES users ON DELETE SET NULL,subject uuid REFERENCES users ON DELETE SET NULL,reason text NOT NULL,status text DEFAULT 'open',created_at timestamptz DEFAULT now());
CREATE TABLE moderation_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),report_id uuid NOT NULL REFERENCES reports ON DELETE CASCADE,action text NOT NULL,created_at timestamptz DEFAULT now());
