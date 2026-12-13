import { test, expect } from "@playwright/test";
import { io, type Socket } from "socket.io-client";
import { randomUUID } from "node:crypto";
test("isolate conversations and attachments, deduplicate retries and reject unauthorized edits", async ({
  request,
  baseURL,
}) => {
  const sockets: Socket[] = [];
  const headers = { origin: baseURL!, "x-orbit": "1" };
  async function account() {
    const phone = "+1555" + Math.floor(1000000 + Math.random() * 9000000);
    const { devCode } = await (
      await request.post("/api/auth/challenge", { headers, data: { phone } })
    ).json();
    const { token, user } = await (
      await request.post("/api/auth/verify", {
        headers,
        data: { phone, code: devCode },
      })
    ).json();
    const socket = io(baseURL!, {
      auth: { token },
      path: "/api/live",
      addTrailingSlash: false,
      transports: ["websocket"],
      extraHeaders: headers,
      reconnection: false,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
    });
    return {
      id: user.id,
      token,
      act: (op: string, fields: Record<string, unknown> = {}) =>
        socket.timeout(7000).emitWithAck("comms", { op, ...fields }),
    };
  }
  try {
    const a = await account(),
      b = await account(),
      outsider = await account();
    const code = (await a.act("inbox")).value.me.code;
    expect((await b.act("invite", { code })).ok).toBe(true);
    expect((await a.act("friend", { peer: b.id, action: "accept" })).ok).toBe(
      true,
    );
    const { value: room } = await a.act("dm", { peer: b.id });
    expect((await b.act("dm", { peer: a.id })).value).toBe(room);
    const started = await a.act("call:invite", { room, mode: "voice" });
    expect(started.ok).toBe(true);
    const call = started.value.id;
    expect((await a.act("call:invite", { room, mode: "video" })).ok).toBe(
      false,
    );
    expect((await outsider.act("call:join", { call })).ok).toBe(false);
    expect((await outsider.act("call:list")).value).toHaveLength(0);
    expect((await b.act("call:list")).value[0].id).toBe(call);
    expect((await b.act("call:decline", { call })).ok).toBe(true);
    expect((await a.act("call:list")).value[0].outcome).toBe("declined");
    expect((await b.act("call:join", { call })).ok).toBe(false);
    const group = (
      await a.act("group", { title: "Test group", members: [b.id] })
    ).value;
    const groupCall = (
      await a.act("call:invite", { room: group, mode: "video" })
    ).value.id;
    expect((await b.act("call:join", { call: groupCall })).ok).toBe(true);
    expect((await b.act("call:heartbeat", { call: groupCall })).ok).toBe(true);
    expect(
      (await a.act("manage", { room: group, action: "remove", peer: b.id })).ok,
    ).toBe(true);
    expect((await b.act("call:heartbeat", { call: groupCall })).ok).toBe(false);
    expect(
      (await a.act("call:list")).value.find(
        (c: { id: string }) => c.id === groupCall,
      ).outcome,
    ).toBe("ended");
    const upload = async (token: string) =>
      request.post("/api/media", {
        data: Buffer.from("test"),
        headers: {
          ...headers,
          authorization: "Bearer " + token,
          "content-type": "application/octet-stream",
          "x-room": room,
        },
      });
    expect((await upload(outsider.token)).status()).toBe(403);
    const { id: file } = await (await upload(a.token)).json();
    expect(file).toBeTruthy();
    const message = { room, client: randomUUID(), body: "Hello", file };
    expect((await a.act("message:send", message)).ok).toBe(true);
    expect((await a.act("message:send", message)).ok).toBe(true);
    const page = await b.act("history", { room });
    expect(page.value).toHaveLength(1);
    const target = { room, message: page.value[0].id };
    expect((await b.act("edit", { ...target, body: "Changed" })).ok).toBe(
      false,
    );
    expect((await b.act("delete", target)).ok).toBe(false);
    expect((await outsider.act("history", { room })).ok).toBe(false);
    expect((await outsider.act("message:send", message)).ok).toBe(false);
    const download = (token: string) =>
      request.get("/api/media/" + file, {
        headers: { authorization: "Bearer " + token },
      });
    expect((await download(outsider.token)).status()).toBe(404);
    expect((await (await download(b.token)).body()).toString()).toBe("test");
    expect((await a.act("delete", target)).ok).toBe(true);
    expect((await download(b.token)).status()).toBe(404);
  } finally {
    for (const socket of sockets) socket.disconnect();
  }
});
