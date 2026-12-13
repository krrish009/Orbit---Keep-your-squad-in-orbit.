CREATE TABLE conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text,
 kind text NOT NULL CHECK(kind IN ('dm','group','world','ephemeral','anonymous')),
 expires_at timestamptz, created_at timestamptz DEFAULT now()
);
CREATE TABLE conversation_members (
 conversation_id uuid REFERENCES conversations ON DELETE CASCADE,
 user_id uuid REFERENCES users ON DELETE CASCADE, role text DEFAULT 'member',
 PRIMARY KEY(conversation_id,user_id)
);
CREATE TABLE messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id uuid NOT NULL REFERENCES conversations ON DELETE CASCADE,
 sender_id uuid REFERENCES users ON DELETE SET NULL, type text NOT NULL,
 payload jsonb NOT NULL, client_msg_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 unlock_at timestamptz, expires_at timestamptz, UNIQUE(conversation_id,client_msg_id)
);
CREATE INDEX messages_timeline ON messages(conversation_id,created_at DESC);
CREATE TABLE message_reactions (
 message_id uuid REFERENCES messages ON DELETE CASCADE,user_id uuid REFERENCES users ON DELETE CASCADE,
 emoji text,PRIMARY KEY(message_id,user_id,emoji)
);
CREATE TABLE message_receipts (
 message_id uuid REFERENCES messages ON DELETE CASCADE,user_id uuid REFERENCES users ON DELETE CASCADE,
 delivered_at timestamptz,read_at timestamptz,PRIMARY KEY(message_id,user_id)
);
CREATE TABLE attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),message_id uuid NOT NULL REFERENCES messages ON DELETE CASCADE,
 object_key text UNIQUE NOT NULL,mime text NOT NULL,bytes bigint CHECK(bytes>=0)
);
CREATE TABLE polls (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),message_id uuid UNIQUE NOT NULL REFERENCES messages ON DELETE CASCADE,options jsonb NOT NULL);
CREATE TABLE poll_votes (poll_id uuid REFERENCES polls ON DELETE CASCADE,user_id uuid REFERENCES users ON DELETE CASCADE,choice int NOT NULL CHECK(choice>=0),PRIMARY KEY(poll_id,user_id));
