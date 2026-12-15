import { z } from "zod";
export const Phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
export const Challenge = z.object({
  phone: Phone,
  captcha: z.string().max(2048).optional(),
});
export const Verify = z.object({
  phone: Phone,
  code: z.string().regex(/^\d{6}$/),
});
export const Google = z.object({
  credential: z.string().min(50).max(8192),
  captcha: z.string().max(2048).optional(),
});
export const Profile = z.object({
  id: z.uuid(),
  name: z.string(),
  createdAt: z.string(),
});
export const Session = z.object({ token: z.string(), user: Profile });
export const Options = z.object({
  authPending: z.boolean().optional(),
  development: z.boolean(),
  google: z.string(),
  siteKey: z.string(),
});
export const Issued = z.object({ devCode: z.string().optional() });
export type User = z.infer<typeof Profile>;
export * from "./comms";
export * from "./calls";
export * from "./arena";
export * from "./ai";
export * from "./worlds";
export * from "./work";
export * from "./vault";
export * from "./protection";
export * from "./social";
