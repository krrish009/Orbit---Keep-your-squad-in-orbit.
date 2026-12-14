ALTER TABLE ai_requests ADD COLUMN operation text NOT NULL DEFAULT 'chat',
 ADD COLUMN input_tokens integer DEFAULT 0, ADD COLUMN output_tokens integer DEFAULT 0,
 ADD COLUMN audio_bytes integer DEFAULT 0, ADD COLUMN cached boolean DEFAULT false;
CREATE INDEX ai_usage ON ai_requests(user_id,created_at);
ALTER TABLE messages ADD COLUMN embedding vector(1536);
CREATE INDEX message_memory ON messages USING hnsw (embedding vector_cosine_ops);
CREATE INDEX transcript_time ON call_transcripts(call_id,at_time);
ALTER TABLE calls ADD COLUMN notes_requested_by uuid REFERENCES users ON DELETE SET NULL;
