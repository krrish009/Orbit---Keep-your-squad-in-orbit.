import { randomInt } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Redis } from "ioredis";
import type { Config } from "./config";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
export function providers(c: Config, redis: Redis) {
  async function post(
    url: string,
    params: Record<string, string>,
    headers: Record<string, string> = {},
  ) {
    const response = await fetch(url, {
      method: "POST",
      body: new URLSearchParams(params),
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error("Provider rejected request");
    return (await response.json()) as Record<string, unknown>;
  }
  const sms = (path: string, params: Record<string, string>) =>
    post(
      "https://verify.twilio.com/v2/Services/" + c.service + "/" + path,
      params,
      {
        Authorization:
          "Basic " + Buffer.from(c.account + ":" + c.auth).toString("base64"),
      },
    );
  return {
    async captcha(token?: string) {
      if (c.development) return true;
      if (!token) return false;
      const data = await post(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        { secret: c.captcha, response: token },
      );
      return (
        data.success === true && data.hostname === new URL(c.origin).hostname
      );
    },
    async issue(phone: string) {
      if (!(await redis.set("cooldown:" + phone, "1", "EX", 60, "NX")))
        return null;
      if (c.development) {
        const devCode = randomInt(100000, 1000000).toString();
        await redis.set("code:" + phone, devCode, "EX", 300);
        return { devCode };
      }
      await sms("Verifications", { To: phone, Channel: "sms" });
      return {};
    },
    async verify(phone: string, code: string) {
      if (c.development)
        return (
          (await redis.eval(
            "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end",
            1,
            "code:" + phone,
            code,
          )) === 1
        );
      return (
        (await sms("VerificationCheck", { To: phone, Code: code })).status ===
        "approved"
      );
    },
    async google(credential: string) {
      if (!c.google) return null;
      const { payload } = await jwtVerify(credential, keys, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: c.google,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub"],
      });
      return payload.sub;
    },
  };
}
