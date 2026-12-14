CREATE TABLE sealed_messages (
 seq bigserial PRIMARY KEY,
 room uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,
 sender uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 nonce text NOT NULL, ciphertext text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(room,nonce)
);
CREATE INDEX vault_latest ON sealed_messages(room,seq DESC);
