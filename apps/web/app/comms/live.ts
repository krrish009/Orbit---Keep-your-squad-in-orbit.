import { useState, useEffect, useCallback, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import {
  Command,
  Notify,
  Inbox,
  History,
  Result,
  Send,
  type Login,
  type Snapshot,
  type Action,
  type Item,
  type Pending,
} from "@orbit/shared-types";
export function readable(error: unknown) {
  return error instanceof Error ? error.message : "Comms unavailable";
}
class Denied extends Error {}
export function useLive(login: Login | null, visible: boolean) {
  const id = login?.user.id,
    token = login?.token;
  const [inbox, setInbox] = useState<Snapshot>();
  const [room, choose] = useState("");
  const [items, show] = useState<Item[]>([]);
  const [more, setMore] = useState(false);
  const [error, warn] = useState("");
  const [connected, setConnected] = useState(false);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [gamesRevision, refreshGames] = useState(0);
  const [callRevision, refreshCalls] = useState(0);
  const [revision, bump] = useState(0);
  const [queue, setQueue] = useState<Pending[]>([]);
  const [failed, fail] = useState("");
  const [atEnd, setAtEnd] = useState(true);
  const [awake, wake] = useState(true);
  const socket = useRef<Socket | null>(null);
  const selected = visible ? room : "";
  const key = "orbit-outbox:" + id;
  const request = useCallback(async (action: Action) => {
    const live = socket.current;
    if (!live?.connected) throw Error("Waiting for connection…");
    const command = Command.safeParse(action);
    if (!command.success) throw new Denied("Check your input and try again.");
    const result = Result.parse(
      await live
        .timeout(
          (action.op === "game:create" && action.ai) || action.op === "social"
            ? 32000
            : 9000,
        )
        .emitWithAck("comms", command.data),
    );
    if (!result.ok) throw new Denied(result.error);
    return result.value;
  }, []);
  const run = useCallback(
    async (action: Action) => {
      try {
        warn("");
        return await request(action);
      } catch (e) {
        warn(readable(e));
        return undefined;
      }
    },
    [request],
  );
  useEffect(() => {
    setInbox(undefined);
    choose("");
    show([]);
    setQueue([]);
    fail("");
    warn("");
    if (!id) return;
    try {
      const data = Send.array().safeParse(
        JSON.parse(sessionStorage.getItem(key) ?? "[]"),
      );
      if (data.success) setQueue(data.data);
    } catch {
      warn("Local queue unavailable. Keep this tab open.");
    }
  }, [id, key]);
  useEffect(() => {
    if (!token || !id) return;
    const live = io(
      process.env.NEXT_PUBLIC_ORBIT_BACKEND || window.location.origin,
      {
        path: "/api/live",
        addTrailingSlash: false,
        transports: ["websocket"],
        auth: { token },
      },
    );
    socket.current = live;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update() {
      if (!timer)
        timer = setTimeout(() => {
          timer = undefined;
          bump((n) => n + 1);
        }, 60);
    }
    function focus() {
      wake(!document.hidden);
      if (!document.hidden) update();
    }
    const offline = () => live.disconnect();
    const reconnect = () => live.connect();
    window.addEventListener("offline", offline);
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", focus);
    live.on("connect", () => {
      setConnected(true);
      warn("");
      update();
    });
    live.on("disconnect", () => setConnected(false));
    live.on("connect_error", () => warn("Comms is reconnecting…"));
    live.on("change", (raw: unknown) => {
      const result = Notify.safeParse(raw);
      if (!result.success) return;
      const { event, user, room } = result.data;
      if (event.startsWith("game:")) {
        refreshGames((n) => n + 1);
        return;
      }
      if (event.startsWith("call:")) {
        refreshCalls((n) => n + 1);
        return;
      }
      if (event === "typing:start" || event === "typing:stop") {
        setTyping((old) => ({
          ...old,
          [room + ":" + user]: event === "typing:start" ? Date.now() + 5000 : 0,
        }));
        return;
      }
      if (
        event === "message:new" &&
        user !== id &&
        document.hidden &&
        localStorage.getItem("orbit-alert:" + id) &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        void navigator.serviceWorker?.getRegistration().then((reg) =>
          reg?.showNotification("Orbit", {
            body: "New message in Comms",
            tag: "orbit-comms",
          }),
        );
      }
      update();
    });
    const clean = setInterval(
      () =>
        setTyping((old) =>
          Object.values(old).some((t) => t < Date.now())
            ? Object.fromEntries(
                Object.entries(old).filter(([, t]) => t > Date.now()),
              )
            : old,
        ),
      1000,
    );
    const poll = setInterval(update, 60000);
    return () => {
      clearInterval(poll);
      clearInterval(clean);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", focus);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", reconnect);
      live.removeAllListeners();
      live.disconnect();
      setConnected(false);
      socket.current = null;
    };
  }, [token, id]);
  useEffect(() => {
    if (!connected) return;
    let active = true;
    void request({ op: "inbox" })
      .then((value) => {
        if (active) setInbox(Inbox.parse(value));
      })
      .catch((e) => {
        if (active) warn(readable(e));
      });
    return () => {
      active = false;
    };
  }, [connected, revision, request]);
  const current = inbox?.rooms.find((r) => r.id === selected);
  useEffect(() => {
    if (
      inbox &&
      selected &&
      !current &&
      !inbox.rooms.some((r) => r.id === selected)
    )
      show([]);
  }, [inbox, selected, current]);
  useEffect(() => {
    show([]);
    setAtEnd(true);
    setMore(false);
  }, [selected]);
  useEffect(() => {
    if (!connected || !selected || !current) return;
    let active = true;
    void request({ op: "history", room: selected })
      .then((value) => {
        if (!active) return;
        const page = History.parse(value);
        show((prev) => {
          const older = prev.filter((m) => m.seq < (page[0]?.seq ?? 0));
          return older.length &&
            page.length === 50 &&
            !prev.some((m) => m.id === page[0].id)
            ? page
            : [...older, ...page];
        });
        setMore(page.length === 50);
      })
      .catch((e) => {
        if (active) warn(readable(e));
      });
    return () => {
      active = false;
    };
  }, [selected, revision, connected, request, current?.id]);
  const seen = useRef(new Map<string, number>());
  useEffect(() => {
    seen.current.clear();
  }, [id, connected]);
  useEffect(() => {
    if (!inbox || !connected) return;
    for (const r of inbox.rooms) {
      if (!r.unread) continue;
      const read =
        r.id === current?.id &&
        atEnd &&
        awake &&
        items.at(-1)?.seq === r.latest;
      const k = r.id + ":" + read;
      if (seen.current.get(k) === r.latest) continue;
      seen.current.set(k, r.latest);
      void request({
        op: "receipt",
        room: r.id,
        read,
        through: r.latest,
      }).catch(() => seen.current.delete(k));
    }
  }, [inbox, connected, awake, current, items, request, atEnd]);
  function save(next: Pending[]) {
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Queue kept in memory only.");
    }
    return next;
  }
  const first = queue[0];
  useEffect(() => {
    if (!connected || !first || failed || inbox?.me.id !== id) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    void request(first)
      .then(() => {
        if (active)
          setQueue((prev) =>
            save(prev.filter((m) => m.client !== first.client)),
          );
      })
      .catch((e) => {
        if (!active) return;
        if (e instanceof Denied) fail(e.message);
        else
          timer = setTimeout(() => {
            if (active) setQueue((prev) => prev.map((m) => ({ ...m })));
          }, 3000);
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [connected, first, failed, request, id, inbox?.me.id]);
  function send(body: string, reply?: string, file?: string) {
    const message = Send.parse({
      op: "message:send",
      body,
      room,
      reply,
      file,
      client: crypto.randomUUID(),
    });
    setQueue((prev) => save([...prev, message]));
  }
  async function earlier() {
    if (!items.length) return;
    const result = await run({ op: "history", room, before: items[0].seq });
    if (!result) return;
    const page = History.parse(result);
    show((old) => (old[0]?.id === items[0].id ? [...page, ...old] : old));
    setMore(page.length === 50);
  }
  return {
    inbox,
    request,
    gamesRevision,
    callRevision,
    current,
    setAtEnd,
    choose,
    items,
    more,
    earlier,
    connected,
    typing,
    error,
    warn,
    run,
    send,
    queue,
    failed,
    retry: () => fail(""),
    discard: () => {
      setQueue((prev) => save(prev.slice(1)));
      fail("");
    },
  };
}
export type Live = ReturnType<typeof useLive>;
