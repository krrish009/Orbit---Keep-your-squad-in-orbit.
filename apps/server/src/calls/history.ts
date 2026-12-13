import { CallList } from "@orbit/shared-types";
import type { Context } from "../chat/gateway";
export async function history({ user, sql }: Context) {
  const rows =
    await sql`select c.id,c.conversation_id room,c.mode,c.starter,coalesce(u.name,'Former member') caller,
 (extract(epoch from c.started_at)*1000)::float8 started,(extract(epoch from c.answered_at)*1000)::float8 answered,
 (extract(epoch from c.ended_at)*1000)::float8 ended,c.outcome,p.joined_at is not null and p.left_at is null as joined,
 p.declined_at is not null or p.left_at is not null as dismissed,
 (select count(*)::int from call_participants a where a.call_id=c.id and a.joined_at is not null and a.left_at is null) as count
 from calls c join call_participants p on c.id=p.call_id join conversation_members m on m.conversation_id=c.conversation_id and m.user_id=p.user_id
 left join users u on u.id=c.starter where p.user_id=${user}
 order by (c.ended_at is null) desc,c.started_at desc limit 100`;
  return CallList.parse(rows);
}
