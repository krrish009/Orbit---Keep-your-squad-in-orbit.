import { revokeMembership } from "../calls/lifecycle";
import type { Action } from "@orbit/shared-types";
import { Rejected, type Context } from "./gateway";
import { requireFriends } from "./squad";
export async function createGroup(
  ctx: Context,
  a: Extract<Action, { op: "group" }>,
) {
  const { sql, user, notify } = ctx;
  await requireFriends(ctx, a.members);
  const ids = [user, ...a.members];
  const id = await sql.begin(async (tx) => {
    const [room] =
      await tx`insert into conversations(kind,title) values('group',${a.title}) returning id`;
    await tx`insert into conversation_members ${tx(ids.map((id) => ({ conversation_id: room.id, user_id: id, role: id === user ? "owner" : "member" })))}`;
    return String(room.id);
  });
  notify(ids);
  return id;
}
export async function manage(
  ctx: Context,
  a: Extract<Action, { op: "manage" }>,
) {
  const { sql, user, notify } = ctx;
  const targets = await sql.begin(async (tx) => {
    const [group] =
      await tx`select id from conversations where id=${a.room} and kind='group' for update`;
    const members =
      await tx`select user_id,role from conversation_members where conversation_id=${a.room} order by user_id`;
    const owner = members.find((v) => v.role === "owner")?.user_id;
    const ids = members.map((m) => String(m.user_id));
    if (
      !group ||
      !ids.includes(user) ||
      (owner !== user && a.action !== "leave")
    )
      throw new Rejected("Group action unavailable.");
    if (a.action === "rename" && a.title)
      await tx`update conversations set title=${a.title} where id=${a.room}`;
    else if (
      a.action === "add" &&
      a.peer &&
      !ids.includes(a.peer) &&
      ids.length < 32
    ) {
      const peer = a.peer;
      const added =
        await tx`insert into conversation_members(conversation_id,user_id) select ${a.room},${peer} where exists(select 1 from friendships where status='accepted' and ((friend_id=${peer} and user_id=${user}) or (friend_id=${user} and user_id=${peer}))) returning user_id`;
      if (!added.length) throw new Rejected("Choose a friend.");
      ids.push(peer);
    } else if (
      a.action === "leave" ||
      (a.action === "remove" &&
        a.peer &&
        a.peer !== user &&
        ids.includes(a.peer))
    ) {
      const peer = a.action === "leave" ? user : a.peer!;
      await tx`delete from conversation_members where conversation_id=${a.room} and user_id=${peer}`;
      if (peer === owner) {
        const next = ids.find((id) => id !== user);
        if (next)
          await tx`update conversation_members set role='owner' where conversation_id=${a.room} and user_id=${next}`;
        else await tx`delete from conversations where id=${a.room}`;
      }
    } else throw new Rejected("Invalid action or group full.");
    return ids;
  });
  if (a.action === "remove" || a.action === "leave")
    await revokeMembership(ctx, a.room, a.action === "leave" ? user : a.peer!);
  notify(targets);
}
