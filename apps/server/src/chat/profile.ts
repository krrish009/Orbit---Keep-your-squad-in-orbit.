import { Identity, type Action } from "@orbit/shared-types";
import type { Context } from "./gateway";
export async function profile({ sql, user }: Context) {
  const [row] = await sql`select * from public_profiles where id=${user}`;
  return Identity.parse(row);
}
export async function updateProfile(
  ctx: Context,
  a: Extract<Action, { op: "profile" }>,
) {
  const { sql, user, notify } = ctx;
  await sql`update users set name=${a.name},avatar=${a.avatar} where id=${user}`;
  const peers =
    await sql`select b.user_id as id from conversation_members a join conversation_members b using(conversation_id) where a.user_id=${user}
 union select case when user_id=${user} then friend_id else user_id end from friendships where ${user} in(user_id,friend_id)`;
  notify([user, ...peers.map((p) => p.id)]);
  return profile(ctx);
}
