CREATE TABLE calls (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,started_at timestamptz DEFAULT now(),ended_at timestamptz);
CREATE TABLE call_participants (call_id uuid REFERENCES calls ON DELETE CASCADE,user_id uuid REFERENCES users ON DELETE CASCADE,joined_at timestamptz DEFAULT now(),left_at timestamptz,consented_at timestamptz,PRIMARY KEY(call_id,user_id));
CREATE TABLE call_transcripts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),call_id uuid NOT NULL REFERENCES calls ON DELETE CASCADE,speaker_id uuid REFERENCES users ON DELETE CASCADE,body text NOT NULL,at_time timestamptz DEFAULT now(),embedding vector(1536));
CREATE TABLE call_summaries (call_id uuid PRIMARY KEY REFERENCES calls ON DELETE CASCADE,summary jsonb NOT NULL);
CREATE TABLE memory_chunks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,source jsonb NOT NULL,embedding vector(1536) NOT NULL);
CREATE INDEX memory_cosine ON memory_chunks USING hnsw(embedding vector_cosine_ops);
CREATE TABLE ai_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,model text NOT NULL,tokens int CHECK(tokens>=0),created_at timestamptz DEFAULT now());
