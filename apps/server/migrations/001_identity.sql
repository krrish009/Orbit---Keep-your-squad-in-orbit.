CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 phone text UNIQUE, google_sub text UNIQUE,
 name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(phone,google_sub)=1)
);
CREATE TABLE devices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 refresh_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL,
 revoked_at timestamptz, created_at timestamptz DEFAULT now()
);
CREATE INDEX devices_user ON devices(user_id);
CREATE TABLE friendships (
 user_id uuid REFERENCES users ON DELETE CASCADE, friend_id uuid REFERENCES users ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('pending','accepted','blocked')),
 PRIMARY KEY(user_id,friend_id), CHECK(user_id<>friend_id)
);
