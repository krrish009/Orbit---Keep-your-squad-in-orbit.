import { randomUUID } from "node:crypto";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { RoomId, type User, Media } from "@orbit/shared-types";
import type { FastifyInstance } from "fastify";
import type { Database } from "../database";
import type { Config } from "../config";
import type { Redis } from "ioredis";
import { writable } from "./rooms";
import { Rejected } from "./gateway";
export function media(
  app: FastifyInstance,
  db: Database,
  redis: Redis,
  config: Config,
  current: (token: string) => Promise<User | null>,
) {
  const sql = db.$client,
    env = process.env;
  const Bucket = env.S3_BUCKET || "orbit-media";
  const accessKeyId =
    env.MINIO_ROOT_USER || (config.development ? "orbit_local" : "");
  const secretAccessKey =
    env.MINIO_ROOT_PASSWORD ||
    (config.development ? "orbit_local_password" : "");
  const s3 = new S3Client({
    endpoint: env.S3_ENDPOINT || "http://127.0.0.1:9000",
    region: env.S3_REGION || "us-east-1",
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  let ready: Promise<unknown> | undefined;
  app.addContentTypeParser(
    "application/octet-stream",
    { parseAs: "buffer" },
    (_req, body, done) => done(null, body),
  );
  app.post(
    "/api/media",
    {
      bodyLimit: 10 * 1024 * 1024,
      config: { rateLimit: { max: 25, timeWindow: 60000 } },
    },
    async (req, res) => {
      const me = await current(req.headers.authorization?.slice(7) ?? "");
      if (!me) return res.code(401).send();
      const room = RoomId.safeParse(req.headers["x-room"]);
      const data = req.body;
      if (!room.success || !Buffer.isBuffer(data) || !data.length)
        return res.code(400).send();
      try {
        await writable(
          { user: me.id, sql, redis, notify: () => {} },
          room.data,
        );
      } catch (e) {
        if (e instanceof Rejected) return res.code(403).send();
        throw e;
      }
      const id = randomUUID();
      let name: string;
      try {
        name = decodeURIComponent(String(req.headers["x-name"] ?? "file"))
          .replace(/[\\/\p{Cc}]/gu, "_")
          .slice(0, 120);
      } catch {
        return res.code(400).send();
      }
      const type = String(req.headers["x-type"]).split(";")[0];
      const mime =
        /^(image\/(jpeg|png|gif|webp)|video\/(webm|mp4)|audio\/(mpeg|wav|mp4|ogg|webm))$/.test(
          type,
        )
          ? type
          : "application/octet-stream";
      const peaks = String(req.headers["x-peaks"] ?? "")
        .split(",")
        .slice(0, 64)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 1);
      const meta = Media.parse({
        id,
        name: name || "file",
        mime,
        bytes: data.length,
        peaks,
      });
      if (config.development)
        await (ready ??= s3
          .send(new HeadBucketCommand({ Bucket }))
          .catch(() => s3.send(new CreateBucketCommand({ Bucket })))
          .catch((error) => {
            ready = undefined;
            throw error;
          }));
      await s3.send(
        new PutObjectCommand({
          Bucket,
          Key: id,
          Body: data,
          ContentType: "application/octet-stream",
        }),
      );
      await sql`insert into pending_uploads(id,user_id,room,metadata) values(${id},${me.id},${room.data},${JSON.stringify(meta)}::jsonb)`;
      return meta;
    },
  );
  app.get<{ Params: { id: string } }>("/api/media/:id", async (req, res) => {
    const me = await current(req.headers.authorization?.slice(7) ?? "");
    if (!me) return res.code(401).send();
    const id = RoomId.safeParse(req.params.id);
    if (!id.success) return res.code(400).send();
    const [row] =
      await sql`select a.object_key from attachments a join messages m on m.id=a.message_id join conversation_members c on c.conversation_id=m.conversation_id where a.id=${id.data} and c.user_id=${me.id} and m.deleted_at is null`;
    if (!row) return res.code(404).send();
    const result = await s3.send(
      new GetObjectCommand({ Bucket, Key: row.object_key }),
    );
    return res
      .type("application/octet-stream")
      .header("Content-Disposition", "attachment")
      .send(result.Body);
  });
}
