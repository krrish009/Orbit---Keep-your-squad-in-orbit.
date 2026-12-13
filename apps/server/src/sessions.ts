import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "drizzle-orm";
import { Profile } from "@orbit/shared-types";
import type { Database } from "./database";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function sessions(db: Database, key: Uint8Array) {
  const options = { issuer: "orbit", audience: "orbit-web" };
  async function profile(id: string, device: string) {
    const [row] = await db.execute(
      sql`select u.id,u.name,u.created_at as "createdAt" from users u join devices d on u.id=d.user_id where u.id=${id} and d.id=${device} and revoked_at is null and expires_at>now()`,
    );
    return row
      ? Profile.parse({
          ...row,
          createdAt: new Date(String(row.createdAt)).toISOString(),
        })
      : null;
  }
  async function grant(id: string, device: string, refresh: string) {
    const user = await profile(id, device);
    if (!user) return null;
    const token = await new SignJWT({ device })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setSubject(id)
      .setIssuer(options.issuer)
      .setAudience(options.audience)
      .setExpirationTime("10m")
      .sign(key);
    return { refresh, session: { token, user } };
  }
  return {
    async login(field: "phone" | "google_sub", value: string) {
      const column = sql.identifier(field);
      const refresh = randomBytes(48).toString("hex");
      const [row] = await db.execute<{
        id: string;
        user_id: string;
      }>(sql`with account as (insert into users(${column},name) values(${value},'Explorer') on conflict(${column}) do update set ${column}=excluded.${column} returning id)
 insert into devices(user_id,refresh_hash,expires_at) select id,${hash(refresh)},now()+interval '30 days' from account returning id,user_id`);
      return grant(row.user_id, row.id, refresh);
    },
    async rotate(old: string) {
      const refresh = randomBytes(48).toString("hex");
      const [row] = await db.execute<{ id: string; user_id: string }>(
        sql`update devices set refresh_hash=${hash(refresh)} where refresh_hash=${hash(old)} and revoked_at is null and expires_at>now() returning id,user_id`,
      );
      return row ? grant(row.user_id, row.id, refresh) : null;
    },
    async revoke(old: string) {
      await db.execute(
        sql`update devices set revoked_at=now() where refresh_hash=${hash(old)}`,
      );
    },
    async current(token: string) {
      const result = await jwtVerify(token, key, {
        ...options,
        algorithms: ["HS256"],
      }).catch(() => null);
      const p = result?.payload;
      return p?.sub && typeof p.device === "string"
        ? profile(p.sub, p.device)
        : null;
    },
  };
}
