INSERT INTO games_catalog(slug,title) VALUES
 ('grid','Tic-Tac-Toe'),('ludo','Ludo'),('chess','Chess'),('prism','Prism Relay');
ALTER TABLE game_sessions ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
 ADD COLUMN revision integer NOT NULL DEFAULT 0;
CREATE INDEX arena_room_recent ON game_sessions(conversation_id,updated_at DESC);
CREATE INDEX arena_clocks ON game_sessions(updated_at) WHERE game='chess' AND finished_at IS NULL;
CREATE INDEX arena_results ON leaderboards(conversation_id,game,score DESC);
