import { revokeMembership } from "../calls/lifecycle";
import type { Action } from "@orbit/shared-types";
import { Rejected, type Context } from "./gateway";
export async function friendship(
  ctx: Context,
  a: Extract<Action, { op: "invite" | "friend" }>,
) {
  const { sql, user, notify } = ctx;
  if (a.op === "invite") {
    const [peer] =
      await sql`insert into friendships(user_id,friend_id,status) select ${user},id,'pending' from users where code=${a.code} and id<>${user} on conflict do nothing returning friend_id`;
    if (!peer) throw new Rejected("Unknown code or already connected.");
    notify([user, peer.friend_id]);
  } else {
    const rows =
      a.action === "accept"
        ? await sql`update friendships set status='accepted' where friend_id=${user} and user_id=${a.peer} and status='pending' returning *`
        : await sql`delete from friendships where ((friend_id=${user} and user_id=${a.peer}) or (friend_id=${a.peer} and user_id=${user})) and status<>'blocked' returning *`;
    if (!rows.length) throw new Rejected("Request no longer available.");
    if (a.action === "remove") {
      const [dm] =
        await sql`select id from conversations where dm_key=${[user, a.peer].sort().join(":")}`;
      if (dm) await revokeMembership(ctx, dm.id, user);
    }
    notify([user, a.peer]);
  }
}
export async function requireFriends({ sql, user }: Context, ids: string[]) {
  const rows =
    await sql`select 1 from friendships where status='accepted' and ((user_id=${user} and friend_id in ${sql(ids)}) or (friend_id=${user} and user_id in ${sql(ids)}))`;
  if (rows.length !== ids.length)
    throw new Rejected("Choose accepted Squad members only.");
}
