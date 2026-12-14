import { Rejected, type Context } from "./gateway";
import { requireFriends } from "./squad";
export async function audience({ sql, user }: Context, room: string) {
  const rows = await sql<
    { user_id: string }[]
  >`select user_id from conversation_members where conversation_id=${room}`;
  const ids = rows.map((r) => r.user_id);
  if (!ids.includes(user)) throw new Rejected("Conversation unavailable.");
  return ids;
}
export async function writable(ctx: Context, room: string) {
  const ids = await audience(ctx, room);
  const [row] = await ctx.sql`select kind from conversations where id=${room}`;
  if (row.kind === "dm")
    await requireFriends(
      ctx,
      ids.filter((id) => id !== ctx.user),
    );
  return ids;
}
export async function direct(ctx: Context, peer: string) {
  await requireFriends(ctx, [peer]);
  const { sql, user, notify } = ctx;
  const key = [user, peer].sort().join(":");
  const id = await sql.begin(async (tx) => {
    const [row] =
      await tx`insert into conversations(kind,dm_key) values('dm',${key}) on conflict(dm_key) do update set dm_key=excluded.dm_key returning id`;
    await tx`insert into conversation_members(conversation_id,user_id) values(${row.id},${user}),(${row.id},${peer}) on conflict do nothing`;
    return String(row.id);
  });
  notify([user, peer]);
  return id;
}
export async function rooms({ sql, user }: Context) {
  return sql`select c.id,c.kind,coalesce(c.title,(select name from users u join conversation_members b on b.user_id=u.id where b.conversation_id=c.id and u.id<>${user} limit 1),'Direct message') title,
 (select json_agg(p order by p.name) from conversation_members b join public_profiles p on p.id=b.user_id where b.conversation_id=c.id) members,
 (select user_id from conversation_members where conversation_id=c.id and role='owner') as owner,
 case when m.deleted_at is not null then 'Message removed' else coalesce(nullif(left(m.payload->>'text',90),''),m.payload->'file'->>'name','') end as preview,
 coalesce(m.seq,0)::float8 as latest,coalesce(m.created_at,c.created_at)::text as updated,
 (select count(*)::int from messages x left join message_receipts r on r.message_id=x.id and r.user_id=${user} where x.conversation_id=c.id and x.sender_id<>${user} and x.deleted_at is null and r.read_at is null) unread
 from conversation_members cm join conversations c on cm.conversation_id=c.id
 left join lateral (select * from messages where conversation_id=c.id order by seq desc limit 1) m on true
 where cm.user_id=${user} and c.kind in ('dm','group') and not exists(select 1 from friendships f where f.status='blocked' and c.dm_key=least(f.user_id,f.friend_id)::text||':'||greatest(f.user_id,f.friend_id)::text) order by updated desc`;
}
