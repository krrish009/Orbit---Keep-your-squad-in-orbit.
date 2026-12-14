import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { io } from "socket.io-client";
const origin = "http://localhost:3000";
const headers = { origin, "x-orbit": "1", "content-type": "application/json" };
const clients = [];
async function auth(type, data) {
  const res = await fetch(origin + "/api/auth/" + type, {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw Error("Local authentication failed: " + res.status);
  return res.json();
}
async function account() {
  const phone = "+1555" + randomInt(1000000, 10000000);
  const { devCode } = await auth("challenge", { phone });
  const { user, token } = await auth("verify", { phone, code: devCode });
  const socket = io(origin, {
    auth: { token },
    path: "/api/live",
    transports: ["websocket"],
    addTrailingSlash: false,
    extraHeaders: { origin },
    reconnection: false,
  });
  clients.push(socket);
  await new Promise((ok, fail) => {
    socket.once("connect", ok);
    socket.once("connect_error", fail);
  });
  return {
    id: user.id,
    token,
    async run(op, fields = {}) {
      const result = await socket
        .timeout(6000)
        .emitWithAck("comms", { op, ...fields });
      if (!result.ok) throw Error(result.error);
      return result.value;
    },
  };
}
try {
  const settings = await (await fetch(origin + "/api/auth/options")).json();
  if (!settings.development)
    throw Error("Requires an isolated development server.");
  const [one, two] = await Promise.all([account(), account()]);
  const { me } = await one.run("inbox");
  await two.run("invite", { code: me.code });
  await one.run("friend", { action: "accept", peer: two.id });
  const room = await one.run("dm", { peer: two.id });
  clients.forEach((s) => s.disconnect());
  const r = spawnSync(
    "k6",
    ["run", "--quiet", "--no-usage-report", "load/delivery.js"],
    {
      stdio: "inherit",
      env: { ...process.env, ROOM: room, FIRST: one.token, SECOND: two.token },
    },
  );
  if (r.error) throw r.error;
  process.exitCode = r.status ?? 1;
} finally {
  clients.forEach((s) => s.disconnect());
}
