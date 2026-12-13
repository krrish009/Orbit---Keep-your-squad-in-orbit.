CREATE UNIQUE INDEX unique_friendship ON friendships(least(user_id,friend_id),greatest(user_id,friend_id));
CREATE INDEX friends_incoming ON friendships(friend_id,status);
