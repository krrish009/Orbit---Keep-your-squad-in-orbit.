import { Queue, type Action } from "@orbit/shared-types";
import { type Context, Rejected } from "./chat/gateway";
import { audience } from "./chat/rooms";
import { revokeMembership } from "./calls/lifecycle";
export async function review(
  ctx: Context,
  a: Extract<Action, { op: "review" }>,
) {
  const { sql, user, notify } = ctx;
  const moderator = (process.env.MODERATOR_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .includes(user);
  if (a.action === "report") {
    await audience(ctx, a.room);
    const [message] =
      await sql`select sender_id from messages where id=${a.message} and conversation_id=${a.room} and deleted_at is null and sender_id<>${user}`;
    if (!message) throw new Rejected("Message unavailable.");
    await sql`insert into reports(reporter,subject,reason,message_id) values(${user},${message.sender_id},${a.reason},${a.message}) on conflict do nothing`;
  }
  if (a.action === "block") {
    const [changed] =
      await sql`update friendships set user_id=${user},friend_id=${a.peer},status='blocked' where status<>'blocked' and ((user_id=${user} and friend_id=${a.peer}) or (user_id=${a.peer} and friend_id=${user})) returning user_id`;
    if (!changed) throw new Rejected("Contact unavailable.");
    const [dm] =
      await sql`select id from conversations where dm_key=${[user, a.peer].sort().join(":")}`;
    if (dm) await revokeMembership(ctx, dm.id, user);
    notify([user, a.peer]);
  }
  if (a.action === "unblock") {
    await sql`delete from friendships where user_id=${user} and friend_id=${a.peer} and status='blocked'`;
    notify([user, a.peer]);
  }
  if (a.action === "resolve") {
    if (!moderator) throw new Rejected("Moderator access required.");
    const room = await sql.begin(async (tx) => {
      const [r] =
        await tx`update reports set status=${a.decision} where id=${a.id} and status='open' returning message_id`;
      if (!r) throw new Rejected("Already reviewed.");
      await tx`insert into moderation_events(report_id,action,reviewer) values(${a.id},${a.decision},${user})`;
      if (a.decision === "remove" && r.message_id) {
        const [m] =
          await tx`update messages set payload='{"text":""}',deleted_at=now(),embedding=null,reply_id=null where id=${r.message_id} returning conversation_id`;
        return m?.conversation_id;
      }
    });
    if (room) {
      const ids =
        await sql`select user_id from conversation_members where conversation_id=${room}`;
      notify(
        ids.map((m) => m.user_id),
        "inbox",
        room,
      );
    }
  }
  const blocked =
    await sql`select u.id,u.name from friendships f join users u on u.id=f.friend_id where f.user_id=${user} and f.status='blocked'`;
  const cases = moderator
    ? await sql`select r.id,r.reason,coalesce(nullif(m.payload->>'text',''),'Attachment or removed message') body from reports r left join messages m on m.id=r.message_id where r.status='open' order by r.created_at limit 50`
    : [];
  return Queue.parse({ moderator, blocked, cases });
}
