import { Pass, type CallMode } from "@orbit/shared-types";
import { Rejected, type Context } from "../chat/gateway";
import { writable } from "../chat/rooms";
import { profile } from "../chat/profile";
import { credentials, ticket } from "./provider";

export async function invite(ctx: Context, room: string, mode: CallMode) {
  credentials();
  const { user, sql, notify } = ctx;
  await writable(ctx, room);
  const name = (await profile(ctx)).name;
  const { id, members } = await sql.begin(async (tx) => {
    await tx`select id from conversations where id=${room} for update`;
    const rows =
      await tx`select user_id from conversation_members where conversation_id=${room}`;
    const members = rows.map((m) => String(m.user_id));
    if (members.length < 2 || !members.includes(user))
      throw new Rejected("Add a Squad member before calling.");
    const [call] =
      await tx`insert into calls(conversation_id,starter,mode) values(${room},${user},${mode}) on conflict do nothing returning id`;
    if (!call) throw new Rejected("A call is already open. Join it in Calls.");
    await tx`insert into call_participants(call_id,user_id,joined_at,seen_at)
 select ${call.id},user_id,case when user_id=${user} then now() end,case when user_id=${user} then now() end from conversation_members where conversation_id=${room}`;
    return { id: String(call.id), members };
  });
  notify(members, "call:invite", room);
  return Pass.parse({ id, room, mode, ...(await ticket(id, user, name)) });
}
export async function join(ctx: Context, id: string) {
  const { sql, user, notify } = ctx;
  const [call] =
    await sql`select c.conversation_id,c.mode,c.starter,p.speaker from calls c join call_participants p on p.call_id=c.id where c.id=${id} and c.ended_at is null and p.user_id=${user}`;
  if (!call) throw new Rejected("Call unavailable.");
  const room = String(call.conversation_id);
  const members = await writable(ctx, room);
  const speaker =
    call.mode !== "stage" || call.starter === user || call.speaker;
  const pass = await ticket(id, user, (await profile(ctx)).name, speaker);
  await sql.begin(async (tx) => {
    const [active] =
      await tx`select id from calls where id=${id} and ended_at is null and (answered_at is not null or started_at>now()-interval '45 seconds') for update`;
    if (!active) throw new Rejected("This call has ended.");
    const [participant] =
      await tx`update call_participants set joined_at=coalesce(joined_at,now()),seen_at=now(),left_at=null,declined_at=null where call_id=${id} and user_id=${user} and exists(select 1 from conversation_members where conversation_id=${room} and user_id=${user}) returning user_id`;
    if (!participant) throw new Rejected("Call unavailable.");
    await tx`update calls set answered_at=coalesce(answered_at,now()) where id=${id} and starter<>${user}`;
  });
  notify(members, "call:join", room);
  return Pass.parse({ id, room, mode: call.mode, speaker, ...pass });
}
