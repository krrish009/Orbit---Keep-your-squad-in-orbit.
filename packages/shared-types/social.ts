import { z } from "zod";
const id = z.uuid(),
  title = z.string().trim().min(1).max(180);
const common = { op: z.literal("social"), room: id };
export const Social = z.discriminatedUnion("action", [
  z.object({ ...common, action: z.literal("read") }),
  z.object({
    ...common,
    action: z.literal("poll"),
    question: title,
    options: z.array(z.string().trim().min(1).max(40)).min(2).max(6),
  }),
  z.object({
    ...common,
    action: z.literal("vote"),
    poll: id,
    choice: z.number().int().min(0).max(5),
  }),
  z.object({
    ...common,
    action: z.literal("post"),
    text: title,
    anonymous: z.boolean(),
    consent: z.boolean(),
  }),
]);
export const Lounge = z.object({
  polls: z.array(
    z.object({
      id,
      question: title,
      options: z.array(z.string()),
      counts: z.array(z.number()),
      choice: z.number().nullable(),
    }),
  ),
  posts: z.array(z.object({ label: z.string(), text: title, at: z.number() })),
  until: z.number(),
});
