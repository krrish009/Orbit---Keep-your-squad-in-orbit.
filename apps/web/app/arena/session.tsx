import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  Lobby,
  Match,
  RoomId,
  type Action,
  type MatchView,
  type Overview,
  type Slug,
  type Level,
} from "@orbit/shared-types";
import { readable, type Live } from "../comms/live";
function useSession(
  live: Live,
  user: string,
  visible: boolean,
  callRoom?: string,
) {
  const { inbox, request, connected, gamesRevision } = live;
  const [channel, setChannel] = useState(""),
    [target, setTarget] = useState("");
  const [lobby, setLobby] = useState<Overview>(),
    [match, setMatch] = useState<MatchView>();
  const [error, warn] = useState(""),
    [busy, setBusy] = useState(false),
    [version, reload] = useState(0);
  const [panel, toggle] = useState(false);
  const [practice, remember] = useState<{ owner: string; id: string }>();
  const [retry, again] = useState(0);
  const soloId = practice?.owner === user ? practice.id : undefined;
  useEffect(() => {
    if (!visible || !connected || !user || soloId || callRoom) return;
    let active = true;
    void request({ op: "game:practice" })
      .then((value) => {
        if (active) {
          remember({ owner: user, id: RoomId.parse(value) });
          warn("");
        }
      })
      .catch((e) => {
        if (active) warn(readable(e));
      });
    return () => {
      active = false;
    };
  }, [visible, connected, user, soloId, callRoom, request, retry]);
  const rooms = (inbox?.rooms ?? []).map(({ id, title, members }) => ({
    id,
    title,
    members,
  }));
  if (soloId && inbox?.me.id === user && !callRoom)
    rooms.push({ id: soloId, title: "Solo practice", members: [inbox.me] });

  const room =
    rooms.find((r) => r.id === (callRoom || live.current?.id || channel)) ??
    (!callRoom ? rooms[0] : undefined);
  const roomId = room?.id;
  const active = !!(visible || live.current || panel);
  const generation = useRef(0);
  function choose(id: string, session = "") {
    setChannel(id);
    setTarget(session);
    setMatch(undefined);
    warn("");
  }
  useEffect(() => {
    setChannel("");
    setTarget("");
    setMatch(undefined);
    setLobby(undefined);
    toggle(false);
  }, [user]);
  useEffect(() => {
    if (!callRoom) toggle(false);
  }, [callRoom]);
  useEffect(() => {
    setLobby(undefined);
    setMatch(undefined);
  }, [roomId]);
  useEffect(() => {
    if (!connected || !roomId || !active) return;
    let alive = true;
    async function sync() {
      if (!roomId) return;
      const stamp = ++generation.current;
      try {
        const [list, state] = await Promise.all([
          request({ op: "game:list", room: roomId }),
          target && (visible || panel)
            ? request({ op: "game:state", room: roomId, id: target })
            : null,
        ]);
        if (!alive || stamp !== generation.current) return;
        setLobby(Lobby.parse(list));
        if (state) setMatch(Match.parse(state));
      } catch (e) {
        if (alive) warn(readable(e));
      }
    }
    void sync();
    const timer = setInterval(sync, target ? 10000 : 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [
    connected,
    roomId,
    active,
    target,
    request,
    gamesRevision,
    version,
    visible,
    panel,
  ]);
  async function apply(action: Action) {
    if (!roomId || busy) return;
    warn("");
    setBusy(true);
    try {
      const result = await request(action);
      generation.current++;
      if (action.op === "game:create") choose(roomId, RoomId.parse(result));
      else if (action.op !== "game:react") setMatch(Match.parse(result));
    } catch (e) {
      warn(readable(e));
    } finally {
      setBusy(false);
      reload((n) => n + 1);
    }
  }
  const create = (game: Slug, level: Level, seats: number, ai = false) =>
    roomId &&
    void apply({ op: "game:create", room: roomId, game, level, seats, ai });
  function move(m: string) {
    if (match)
      void apply({
        op: "game:move",
        id: match.id,
        room: match.room,
        seq: match.seq,
        move: m,
      });
  }
  const person = (id: string) => room?.members.find((m) => m.id === id);
  const name = (id: string) =>
    id === "bot"
      ? "Orbit bot"
      : id === user
        ? "You"
        : (person(id)?.name ?? "Former member");
  return {
    rooms,
    solo: !!room && room.id === soloId,
    retryPractice: () => again((n) => n + 1),
    room,
    user,
    match: match?.room === roomId && match?.id === target ? match : undefined,
    target,
    lobby,
    apply,
    choose,
    create,
    move,
    error,
    busy: busy || !connected,
    connected,
    panel,
    toggle,
    name,
    person,
    refresh: () => reload((n) => n + 1),
  };
}
type ArenaState = ReturnType<typeof useSession> & {
  comms: () => void;
  open: (room: string, id?: string) => void;
};
const Context = createContext<ArenaState | null>(null);
export function ArenaProvider({
  live,
  user,
  visible,
  callRoom,
  navigate,
  comms,
  children,
}: {
  live: Live;
  user: string;
  visible: boolean;
  callRoom?: string;
  navigate: () => void;
  comms: () => void;
  children: ReactNode;
}) {
  const state = useSession(live, user, visible, callRoom);
  return (
    <Context.Provider
      value={{
        ...state,
        comms,
        open: (room, id) => {
          state.choose(room, id);
          navigate();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useArena() {
  const state = useContext(Context);
  if (!state) throw Error("Missing Arena provider");
  return state;
}
