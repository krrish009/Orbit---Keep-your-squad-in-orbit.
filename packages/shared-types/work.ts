import { z } from "zod";
import { Point } from "./worlds";
const id = z.uuid(),
  title = z.string().trim().min(1).max(160),
  time = z.number().int().positive().max(8640000000000000);
const note = Point.extend({ id, text: title });
const stroke = z.array(Point).min(2).max(140);
export const Sheet = z.object({
  notes: z.array(note).max(32).default([]),
  lines: z.array(stroke).max(70).default([]),
  code: z.string().max(5000).default(""),
});
const scope = { op: z.literal("work"), room: id };
export const Work = z.discriminatedUnion("action", [
  z.object({ ...scope, action: z.literal("read") }),
  z.object({
    ...scope,
    action: z.literal("save"),
    revision: z.number().int().nonnegative(),
    sheet: Sheet,
  }),
  z.object({
    ...scope,
    action: z.literal("task"),
    title,
    due: time.nullable(),
  }),
  z.object({ ...scope, action: z.literal("check"), id, done: z.boolean() }),
  z.object({ ...scope, action: z.literal("delete"), id }),
  z.object({ ...scope, action: z.literal("schedule"), title, at: time }),
  z.object({ ...scope, action: z.literal("cancel"), id }),
]);
export const Desk = z.object({
  sheet: Sheet,
  revision: z.number(),
  todos: z.array(
    z.object({ id, title, done: z.boolean(), due: time.nullable() }),
  ),
  events: z.array(z.object({ id, title, creator: id, at: time })),
});
export type Workspace = z.infer<typeof Desk>;
export type Operation = z.infer<typeof Work>;
