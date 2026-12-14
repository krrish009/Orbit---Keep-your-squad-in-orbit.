ALTER TABLE users ADD COLUMN safe_mode boolean NOT NULL DEFAULT false, ADD COLUMN minutes int NOT NULL DEFAULT 30 CHECK(minutes BETWEEN 5 AND 120);
CREATE TABLE play_ticks (user_id uuid REFERENCES users ON DELETE CASCADE,day date,bucket int,PRIMARY KEY(user_id,day,bucket));
