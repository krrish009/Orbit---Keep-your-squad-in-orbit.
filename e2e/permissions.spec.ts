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
    const ai = async (token: string, consent: boolean, task = "Review tone") =>
      request.post("/api/ai", {
        headers: { ...headers, authorization: "Bearer " + token },
        data: { room, task, input: "hello", consent },
      });
    expect((await ai(a.token, false)).status()).toBe(400);
    expect((await ai(outsider.token, true)).status()).toBe(403);
    expect((await ai(a.token, true)).status()).toBe(200);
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
    const control = (
      actor: typeof a,
      action: string,
      extra: Record<string, unknown> = {},
    ) => actor.act("call:studio", { call: groupCall, action, ...extra });
    expect((await control(outsider, "read")).ok).toBe(false);
    expect((await control(b, "mood", { mood: "Party" })).ok).toBe(false);
    expect((await control(a, "mood", { mood: "Party" })).value.mood).toBe(
      "Party",
    );
    const launch = await control(a, "poll", {
      question: "Another round?",
      options: ["Yes", "No"],
    });
    expect(launch.ok, launch.error).toBe(true);
    const poll = launch.value.poll.id;
    expect((await control(b, "vote", { poll, choice: 2 })).ok).toBe(false);
    await control(b, "vote", { poll, choice: 1 });
    expect(
      (await control(b, "vote", { poll, choice: 0 })).value.poll.votes,
    ).toEqual([1, 0]);
    expect((await control(b, "close", { poll })).ok).toBe(false);
    await control(a, "close", { poll });
    expect((await control(b, "vote", { poll, choice: 1 })).ok).toBe(false);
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
    const report = { action: "report", ...target, reason: "test review" };
    expect((await outsider.act("review", report)).ok).toBe(false);
    expect((await b.act("review", report)).value.cases).toEqual([]);
    expect(
      (
        await b.act("review", {
          action: "resolve",
          id: randomUUID(),
          decision: "remove",
        })
      ).ok,
    ).toBe(false);
    const action = { room, action: "read" };
    expect((await outsider.act("work", action)).ok).toBe(false);
    expect((await outsider.act("vault", { room })).ok).toBe(false);
    const save = {
      room,
      action: "save",
      revision: 0,
      sheet: { code: "const a = 1" },
    };
    expect((await a.act("work", save)).value.revision).toBe(1);
    expect((await b.act("work", save)).ok).toBe(false);
    expect((await b.act("work", action)).value.sheet.code).toBe(
      save.sheet.code,
    );
    const task = await a.act("work", {
      room,
      action: "task",
      title: "Private task",
      due: null,
    });
    expect(task.value.todos).toHaveLength(1);
    expect((await b.act("work", action)).value.todos).toHaveLength(0);
    const event = (
      await a.act("work", {
        room,
        action: "schedule",
        title: "Demo",
        at: Date.now() + 600000,
      })
    ).value.events[0];
    expect(
      (await b.act("work", { room, action: "cancel", id: event.id })).value
        .events,
    ).toHaveLength(1);
    expect(
      (await a.act("work", { room, action: "cancel", id: event.id })).value
        .events,
    ).toHaveLength(0);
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
    const voteRoom = await a.act("social", {
      action: "poll",
      room,
      question: "Visit?",
      options: ["Yes", "No"],
    });
    expect(voteRoom.ok, voteRoom.error).toBe(true);
    const pollId = voteRoom.value.polls[0].id;
    expect(voteRoom.value.polls[0].question).toBe("Visit?");
    const vote = { action: "vote", room, poll: pollId, choice: 1 };
    expect((await outsider.act("social", vote)).ok).toBe(false);
    expect((await b.act("social", vote)).value.polls[0].counts).toEqual([0, 1]);
    expect(
      (await b.act("social", { ...vote, choice: 0 })).value.polls[0].counts,
    ).toEqual([1, 0]);
    const flash = await b.act("social", {
      action: "post",
      room,
      text: "Temporary question",
      anonymous: true,
      consent: false,
    });
    expect(flash.ok, flash.error).toBe(true);
    expect(flash.value.posts[0].label).toBe("Anonymous");
    expect(
      JSON.stringify((await a.act("history", { room })).value),
    ).not.toContain("Temporary question");
    const privateRoom = (await a.act("game:practice")).value;
    expect((await a.act("game:practice")).value).toBe(privateRoom);
    expect((await b.act("game:list", { room: privateRoom })).ok).toBe(false);
    expect(
      (
        await a.act("game:create", {
          room: privateRoom,
          game: "grid",
          level: "human",
          seats: 2,
        })
      ).ok,
    ).toBe(false);
    expect(JSON.stringify((await a.act("inbox")).value.rooms)).not.toContain(
      privateRoom,
    );
    const join = { room, action: "join" };
    expect((await outsider.act("world", join)).ok).toBe(false);
    expect((await a.act("world", join)).value.xp).toBe(10);
    expect((await a.act("world", join)).value.xp).toBe(10);
    expect(
      (await a.act("world", { room, action: "style", style: "Solar" })).ok,
    ).toBe(false);
    await b.act("world", join);
    const track = (
      await a.act("world", {
        room,
        action: "add",
        clip: { title: "demo.mp4", size: 1200, kind: "video" },
      })
    ).value.queue[0].id;
    expect(
      (await b.act("world", { room, action: "vote", track })).value.queue[0]
        .votes,
    ).toEqual([b.id]);
    await b.act("world", {
      room,
      action: "clock",
      track,
      playing: true,
      seconds: 9,
    });
    expect(
      (await a.act("world", { room, action: "read" })).value.clock,
    ).toMatchObject({ track, playing: true, seconds: 9 });
    const walk = { room, x: 40, y: 50 };
    expect((await outsider.act("world:move", walk)).ok).toBe(false);
    await a.act("world:move", walk);
    expect(
      (await b.act("world:move", { ...walk, x: 80 })).value.find(
        (v: { id: string }) => v.id === a.id,
      ).near,
    ).toBe(false);
    expect(
      (await b.act("world:move", walk)).value.find(
        (v: { id: string }) => v.id === a.id,
      ).near,
    ).toBe(true);
    const capsule = {
      room,
      action: "seal",
      key: randomUUID(),
      body: "future-note",
      at: Date.now() + 2500,
    };
    expect((await a.act("world", capsule)).ok).toBe(true);
    expect(JSON.stringify(await b.act("history", { room }))).not.toContain(
      "future-note",
    );
    await expect
      .poll(
        async () => JSON.stringify((await b.act("history", { room })).value),
        { timeout: 9000 },
      )
      .toContain("future-note");
    const create = async (game: string, level = "human", channel = room) => {
      const r = await a.act("game:create", {
        game,
        level,
        room: channel,
        seats: 2,
      });
      expect(r.ok, r.error).toBe(true);
      return { room: channel, id: r.value };
    };
    const grid = await create("grid");
    expect((await outsider.act("game:join", grid)).ok).toBe(false);
    expect((await outsider.act("game:state", grid)).ok).toBe(false);
    const joined = await b.act("game:join", grid);
    expect(joined.value.status).toBe("playing");
    const move = (player: typeof a, seq: number, m: string) =>
      player.act("game:move", { ...grid, seq, move: m });
    expect((await move(b, 1, "4")).ok).toBe(false);
    const pair = await Promise.all([move(a, 1, "0"), move(a, 1, "0")]);
    expect(pair.filter((r) => r.ok)).toHaveLength(1);
    await move(b, 2, "4");
    await move(a, 3, "1");
    await move(b, 4, "5");
    const end = await move(a, 5, "2");
    expect(end.value.winner).toBe(a.id);
    await move(a, 5, "2");
    expect((await a.act("game:list", { room })).value.leaders[0].wins).toBe(1);
    const cards = await create("prism", "easy");
    const observer = await b.act("game:state", cards);
    expect(observer.value.board.hand).toEqual([]);
    expect(observer.value.board.legal).toEqual([]);
    expect(JSON.stringify(observer.value)).not.toContain("deck");
    const chess = await create("chess", "hard");
    const reply = await a.act("game:move", { ...chess, seq: 0, move: "e2e4" });
    expect(reply.value.seq).toBe(2);
    expect(reply.value.board.turn).toBe(0);
    const ludo = await create("ludo", "easy");
    const roll = await a.act("game:move", { ...ludo, seq: 0, move: "roll" });
    expect(roll.value.board.die).toBeGreaterThan(0);
    expect(
      (await a.act("protect", { settings: { safe: true, minutes: 5 } })).value
        .safe,
    ).toBe(true);
    expect(
      (
        await a.act("message:send", {
          room,
          client: randomUUID(),
          body: "shut up!!!!",
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await a.act("game:create", {
          room,
          game: "teen",
          level: "easy",
          seats: 2,
        })
      ).ok,
    ).toBe(false);
    await create("four", "easy");
    expect((await a.act("protect")).value.used).toBeGreaterThan(0);
    expect(
      (await b.act("review", { action: "block", peer: a.id })).value.blocked,
    ).toHaveLength(1);
    expect(
      (
        await a.act("message:send", {
          room,
          client: randomUUID(),
          body: "hello",
        })
      ).ok,
    ).toBe(false);
    expect(
      (await b.act("review", { action: "unblock", peer: a.id })).value.blocked,
    ).toHaveLength(0);
  } finally {
    for (const socket of sockets) socket.disconnect();
  }
});
