import { z } from "zod";
export const Preference = z.object({
  safe: z.boolean(),
  minutes: z.number().int().min(5).max(120),
});
export const Protection = Preference.extend({ used: z.number() });
export const Protect = z.object({
  op: z.literal("protect"),
  settings: Preference.optional(),
});
const id = z.uuid();
export const Review = z.discriminatedUnion("action", [
  z.object({ op: z.literal("review"), action: z.literal("read") }),
  z.object({
    op: z.literal("review"),
    action: z.literal("report"),
    room: id,
    message: id,
    reason: z.string().trim().min(1).max(300),
  }),
  z.object({ op: z.literal("review"), action: z.literal("block"), peer: id }),
  z.object({ op: z.literal("review"), action: z.literal("unblock"), peer: id }),
  z.object({
    op: z.literal("review"),
    action: z.literal("resolve"),
    id,
    decision: z.enum(["dismiss", "remove"]),
  }),
]);
export const Queue = z.object({
  moderator: z.boolean(),
  blocked: z.array(z.object({ id, name: z.string() })),
  cases: z.array(z.object({ id, reason: z.string(), body: z.string() })),
});
