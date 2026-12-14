import { z } from "zod";
export const Scene = z.enum(["Café", "Rooftop", "Cozy room"]);
export const styles = { Comet: 0, Aurora: 20, Solar: 50, Eclipse: 100 };
export const Style = z.enum(["Comet", "Aurora", "Solar", "Eclipse"]);
const id = z.uuid(),
  unit = z.number().min(0).max(100);
export const Point = z.object({ x: unit, y: unit });
export const Nearby = z.array(
  Point.extend({ id, near: z.boolean(), style: Style }),
);
export const VoicePass = z.object({ url: z.string(), token: z.string() });
const clip = z.object({
  title: z.string().trim().min(1).max(90),
  size: z.number().int().positive(),
  kind: z.enum(["audio", "video"]),
});
const Track = clip.extend({ id, votes: z.array(id) });
const Clock = z.object({
  track: id,
  playing: z.boolean(),
  at: z.number(),
  seconds: z.number().min(0).max(86400),
});
const mark = z.array(Point).min(1).max(120);
export const SharedSpace = z.object({
  queue: z.array(Track).default([]),
  clock: Clock.nullable().default(null),
  lines: z.array(mark).default([]),
});
export const Space = SharedSpace.extend({
  now: z.number(),
  scene: Scene,
  xp: z.number(),
  streak: z.number(),
  style: Style,
  pending: z.array(z.number()),
});
const base = { op: z.literal("world"), room: id };
export const WorldAction = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("read") }),
  z.object({ ...base, action: z.literal("join") }),
  z.object({ ...base, action: z.literal("voice") }),
  z.object({ ...base, action: z.literal("scene"), scene: Scene }),
  z.object({ ...base, action: z.literal("style"), style: Style }),
  z.object({ ...base, action: z.literal("add"), clip }),
  z.object({ ...base, action: z.literal("vote"), track: id }),
  z.object({ ...base, action: z.literal("remove"), track: id }),
  z.object({
    ...base,
    action: z.literal("clock"),
    ...Clock.omit({ at: true }).shape,
  }),
  z.object({ ...base, action: z.literal("draw"), line: mark }),
  z.object({ ...base, action: z.literal("clear") }),
  z.object({
    ...base,
    action: z.literal("seal"),
    key: id,
    body: z.string().trim().min(1).max(2000),
    at: z.number().int().positive(),
  }),
]);
export const Move = Point.extend({ op: z.literal("world:move"), room: id });
export type WorldInput = z.infer<typeof WorldAction>;
export type Sector = z.infer<typeof Space>;
export type Crowd = z.infer<typeof Nearby>;
