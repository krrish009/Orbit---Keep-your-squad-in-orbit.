ALTER TABLE users ADD COLUMN avatar text NOT NULL DEFAULT '🪐',
 ADD COLUMN code text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)) UNIQUE,
 ADD COLUMN last_seen timestamptz;
CREATE VIEW public_profiles AS SELECT id,name,avatar,code FROM users;
