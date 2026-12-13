import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { setTimeout as sleep } from "node:timers/promises";

export async function migrations() {
  const dir = new URL("../migrations/", import.meta.url);
  return Promise.all(
    (await readdir(dir))
      .filter((x) => x.endsWith(".sql"))
      .sort()
      .map(async (name) => {
        const body = await readFile(new URL(name, dir), "utf8");
        return {
          name,
          body,
          hash: createHash("sha256").update(body).digest("hex"),
        };
      }),
  );
}
export async function connect(url: string) {
  const pool = postgres(url, {
    max: process.env.SINGLE_CONNECTION === "1" ? 1 : 10,
    connect_timeout: 3,
  });
  for (let i = 0; ; i++) {
    try {
      await pool`select 1`;
      break;
    } catch (error) {
      if (i >= 29) throw error;
      await sleep(1000);
    }
  }
  await pool.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(873901)`;
    await tx`create table if not exists orbit_migrations(name text primary key, hash text not null)`;
    for (const m of await migrations()) {
      const [row] =
        await tx`select hash from orbit_migrations where name=${m.name}`;
      if (row) {
        if (row.hash !== m.hash) throw Error("Changed migration " + m.name);
        continue;
      }
      await tx.unsafe(m.body).simple();
      await tx`insert into orbit_migrations values(${m.name},${m.hash})`;
    }
  });
  return drizzle(pool);
}
export type Database = Awaited<ReturnType<typeof connect>>;
