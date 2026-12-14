import { Desk, type Operation } from "@orbit/shared-types";
import { Rejected, type Context } from "./chat/gateway";
import { writable } from "./chat/rooms";
export async function work(ctx: Context, a: Operation) {
  const { sql, user } = ctx,
    room = a.room;
  await writable(ctx, room);
  return sql.begin(async (tx) => {
    const [access] =
      await tx`select 1 from conversation_members where conversation_id=${room} and user_id=${user} for share`;
    if (!access) throw new Rejected("Room unavailable");
    await tx`insert into whiteboards(conversation_id,content) values(${room},'{}') on conflict do nothing`;
    if (a.action === "save") {
      const [saved] =
        await tx`update whiteboards set revision=revision+1,content=${JSON.stringify(a.sheet)}::jsonb where conversation_id=${room} and revision=${a.revision} returning id`;
      if (!saved)
        throw new Rejected(
          "The board changed. Review the latest version and try again.",
        );
    }
    if (a.action === "task")
      await tx`insert into tasks(owner_id,room,title,due_at) values(${user},${room},${a.title},${a.due ? new Date(a.due).toISOString() : null}::timestamptz)`;
    if (a.action === "check")
      await tx`update tasks set done=${a.done} where owner_id=${user} and room=${room} and id=${a.id}`;
    if (a.action === "delete")
      await tx`delete from tasks where owner_id=${user} and room=${room} and id=${a.id}`;
    if (a.action === "schedule") {
      if (a.at <= Date.now()) throw new Rejected("Choose a future call time.");
      await tx`insert into scheduled_events(creator,conversation_id,title,starts_at) values(${user},${room},${a.title},${new Date(a.at).toISOString()}::timestamptz)`;
    }
    if (a.action === "cancel")
      await tx`delete from scheduled_events where id=${a.id} and creator=${user} and conversation_id=${room}`;
    const [board] =
      await tx`select content sheet, revision::float8 revision from whiteboards where conversation_id=${room}`;
    const todos =
      await tx`select id,title,done,round(extract(epoch from due_at)*1000)::float8 due from tasks where room=${room} and owner_id=${user} order by done,due_at,id limit 100`;
    const events =
      await tx`select id,creator,title,round(extract(epoch from starts_at)*1000)::float8 at from scheduled_events where conversation_id=${room} and starts_at>now()-interval '1 day' order by starts_at limit 100`;
    return Desk.parse({ ...board, todos, events });
  });
}
