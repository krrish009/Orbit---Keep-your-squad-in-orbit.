import { randomBytes } from "node:crypto";
import dotenv from "dotenv";
dotenv.config({
  path: new URL("../../../.env", import.meta.url).pathname,
  quiet: true,
});
export function settings(env: NodeJS.ProcessEnv) {
  const development =
    env.NODE_ENV !== "production" &&
    (env.AUTH_MODE ?? "development") === "development";
  const required = (key: string, fallback = "") => {
    const value = env[key] || (development ? fallback : "");
    if (!value) throw Error("Missing " + key);
    return value;
  };
  const origin = required("APP_ORIGIN", "http://localhost:3000");
  const key = required("JWT_SECRET", randomBytes(48).toString("hex"));
  if (key.length < 32 || (!development && !origin.startsWith("https://")))
    throw Error("Check JWT secret and HTTPS origin");
  const pending =
    !development &&
    env.ALLOW_PENDING_AUTH === "true" &&
    [
      "TURNSTILE_SITE_KEY",
      "TURNSTILE_SECRET",
      "TWILIO_ACCOUNT_SID",
      "TWILIO_AUTH_TOKEN",
      "TWILIO_VERIFY_SID",
    ].some((key) => !env[key]?.trim());
  const provider = (key: string) =>
    development || pending ? "" : required(key);
  return {
    authPending: pending,
    development,
    origin,
    key: new TextEncoder().encode(key),
    db: required(
      "DATABASE_URL",
      "postgres://orbit:orbit_local@127.0.0.1:5432/orbit",
    ),
    redis: required("REDIS_URL", "redis://127.0.0.1:6379"),
    google: pending ? "" : env.GOOGLE_CLIENT_ID || "",
    siteKey: provider("TURNSTILE_SITE_KEY"),
    captcha: provider("TURNSTILE_SECRET"),
    account: provider("TWILIO_ACCOUNT_SID"),
    auth: provider("TWILIO_AUTH_TOKEN"),
    service: provider("TWILIO_VERIFY_SID"),
  };
}
export type Config = ReturnType<typeof settings>;
