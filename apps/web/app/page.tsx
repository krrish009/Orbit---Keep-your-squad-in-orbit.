"use client";
import { Safety } from "./protection";
import { Worlds } from "./worlds";
import { useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  Aperture,
  Pause,
  Play,
  AudioLines,
  Gamepad2,
  Globe2,
  LayoutGrid,
  MessageCircle,
  Orbit,
  PanelRight,
  Settings2,
  Sparkles,
  X,
  LogOut,
  ArrowUpRight,
  UserRound,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import { Panel, Rail, Stat, Status } from "@orbit/ui";
import { Session, type Login } from "@orbit/shared-types";
import { Access, request } from "./access";
import { usePreferences, modes } from "./preferences";
import { OrbitMap } from "./OrbitMap";
import { Assistant, Copilot } from "./ai";
import { ArenaProvider } from "./arena/session";
import { Arena } from "./arena";
import { Comms } from "./comms";
import { useLive } from "./comms/live";
import { CallContext, CallOverlay, CallHub } from "./calls";
import { useCalls } from "./calls/useCalls";
import "./dashboard.css";
import "./mobile.css";
import "./calls/calls.css";
import "./arena/arena.css";
import "./polish.css";

const sections = [
  {
    name: "Home",
    icon: LayoutGrid,
    description: "A shared space for conversations, calls and game nights.",
    phase: 0,
  },
  {
    name: "Comms",
    icon: MessageCircle,
    description:
      "Direct messages, group conversations and voice notes for your squad.",
    phase: 1,
  },
  {
    name: "Calls",
    icon: AudioLines,
    description: "Voice, video and screen sharing in a single room.",
    phase: 2,
  },
  {
    name: "Arena",
    icon: Gamepad2,
    description: "Pick from 15 board, card, puzzle and party games.",
    phase: 3,
  },
  {
    name: "Copilot",
    icon: Sparkles,
    description:
      "Catch up on conversations and translate messages with consent.",
    phase: 4,
  },
  {
    name: "Worlds",
    icon: Globe2,
    description: "Explore shared rooms and hang out with nearby friends.",
    phase: 6,
  },
];
function Dashboard() {
  useEffect(() => {
    const hide = () =>
      document.documentElement.toggleAttribute("data-private", document.hidden);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  const [safe, protect] = useState(false);
  const [selected, select] = useState("Home");
  const [open, setOpen] = useState(true);
  const [settings, show] = useState(false);
  const [session, enter] = useState<Login | null>(null);
  const user = session?.user;
  const live = useLive(session, selected === "Comms");
  const calls = useCalls(live, user?.id);
  const unread = live.inbox?.rooms.reduce((n, r) => n + r.unread, 0) ?? 0;
  function navigate(name: string) {
    select(name);
    if (["Comms", "Calls", "Arena", "Copilot", "Worlds"].includes(name))
      setOpen(!session);
    else if (!session) setOpen(true);
  }
  const [loading, load] = useState(true);
  const [error, setError] = useState("");
  const { mode, lite, paused, change } = usePreferences();
  const health = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const r = await fetch("/api/health");
      return r.ok && (await r.json()).ready === true;
    },
    refetchInterval: 30000,
    retry: false,
  });
  useEffect(() => {
    if (new URLSearchParams(location.search).has("plan")) {
      select("Worlds");
      setOpen(false);
    }
    if (new URLSearchParams(location.search).has("comms")) {
      select("Comms");
      setOpen(false);
    }
    void usePreferences.persist.rehydrate();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/sw.js")
        .catch(() => console.warn("Offline fallback unavailable"));
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const data = Session.parse(await request("refresh", {}));
        if (!controller.signal.aborted) enter(data);
      } catch (error) {
        if (
          !controller.signal.aborted &&
          navigator.onLine &&
          error instanceof Error &&
          error.message.includes("Invalid or expired")
        )
          enter(null);
      } finally {
        if (!controller.signal.aborted) load(false);
      }
    };
    const id = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 540000);
    const resume = () => {
      if (!controller.signal.aborted) void refresh();
    };
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      window.removeEventListener("online", resume);
      clearTimeout(id);
      clearInterval(timer);
    };
  }, []);
  const active = sections.find((s) => s.name === selected) ?? sections[0];
  return (
    <MotionConfig reducedMotion={lite ? "always" : "user"}>
      <div
        className="shell"
        data-comms={selected === "Comms" && !!session}
        data-mode={mode}
        data-lite={lite}
        data-paused={paused}
        data-safe={!!session && safe}
      >
        <Assistant token={session?.token ?? ""} rooms={live.inbox?.rooms ?? []}>
          <ArenaProvider
            live={live}
            user={user?.id ?? ""}
            visible={selected === "Arena" && !!session}
            callRoom={calls.pass?.room}
            navigate={() => navigate("Arena")}
            comms={() => navigate("Comms")}
          >
            <CallContext.Provider value={calls}>
              <header inert={!!calls.pass}>
                <button className="logo" onClick={() => select("Home")}>
                  <Orbit size={34} />
                  ORBIT
                </button>
                <div className="tools">
                  {unread > 0 && (
                    <button
                      className="unread"
                      aria-label={unread + " unread messages"}
                      onClick={() => navigate("Comms")}
                    >
                      <MessageCircle />
                      {unread}
                    </button>
                  )}
                  {user && (
                    <Safety key={user.id} live={live} changed={protect} />
                  )}
                  <Status online={health.data === true}>
                    {health.data
                      ? "Gateway online"
                      : health.isPending
                        ? "Connecting"
                        : "Offline"}
                  </Status>
                  <button
                    aria-label="Display settings"
                    aria-expanded={settings}
                    onClick={() => show(!settings)}
                  >
                    <Settings2 />
                  </button>
                  <button
                    aria-label="Toggle account"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                  >
                    <PanelRight />
                  </button>
                </div>
                {settings && (
                  <Panel className="preferences">
                    <div className="flex items-center justify-between">
                      <h3>Appearance</h3>
                      <button
                        aria-label="Close settings"
                        onClick={() => show(false)}
                      >
                        <X />
                      </button>
                    </div>
                    <label>
                      Mode
                      <select
                        value={mode}
                        onChange={(e) => change({ mode: e.target.value })}
                      >
                        {modes.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={lite}
                        onChange={(e) => change({ lite: e.target.checked })}
                      />{" "}
                      Lite mode
                    </label>
                  </Panel>
                )}
              </header>
              <main
                inert={!!calls.pass}
                data-calls={selected === "Calls" && !!session}
              >
                <Rail items={sections} active={selected} select={navigate} />
                {selected === "Worlds" && session ? (
                  <Worlds live={live} />
                ) : selected === "Copilot" && session ? (
                  <Copilot />
                ) : selected === "Arena" && session ? (
                  <Arena />
                ) : selected === "Calls" && session ? (
                  <CallHub
                    user={session.user.id}
                    rooms={live.inbox?.rooms ?? []}
                    calls={calls}
                    comms={() => navigate("Comms")}
                  />
                ) : selected === "Comms" && session ? (
                  <Comms live={live} token={session.token} />
                ) : (
                  <>
                    <div className="center">
                      <Panel className="hero brackets">
                        <OrbitMap />
                        <div className="copy" key={active.name}>
                          <div className="eyebrow">
                            <Aperture size={16} />{" "}
                            {active.name === "Worlds"
                              ? "Sign in to explore Worlds"
                              : active.name === "Copilot"
                                ? "Sign in to use Copilot"
                                : active.name === "Arena"
                                  ? "Sign in to play"
                                  : active.name === "Calls"
                                    ? "Sign in to call"
                                    : active.name === "Comms"
                                      ? "Sign in to chat"
                                      : active.phase
                                        ? "Planned · Phase 0" + active.phase
                                        : "Mission control"}
                          </div>
                          <h1>
                            {active.phase ? (
                              active.name
                            ) : (
                              <>
                                <span>Keep your</span> <span>squad in</span>{" "}
                                <span>
                                  <em>orbit.</em>
                                </span>
                              </>
                            )}
                          </h1>
                          <p className={active.phase ? "preview" : ""}>
                            {active.description}
                          </p>
                          {active.phase > 0 && (
                            <button
                              className="back"
                              onClick={() => select("Home")}
                            >
                              ← Back to home
                            </button>
                          )}
                        </div>
                        <div className="telemetry">
                          <small>SYS / 0{active.phase}</small>
                          <span />
                          <small>ORBIT &nbsp; // &nbsp; 01</small>
                          {!lite && (
                            <button
                              className="motion-control"
                              aria-label={
                                paused ? "Resume animation" : "Pause animation"
                              }
                              title={
                                paused ? "Resume animation" : "Pause animation"
                              }
                              onClick={() => change({ paused: !paused })}
                            >
                              {paused ? (
                                <Play size={13} />
                              ) : (
                                <Pause size={13} />
                              )}
                            </button>
                          )}
                        </div>
                      </Panel>
                      <div className="section-title">
                        <h3>Explore Orbit</h3>
                        <small>Quick launch</small>
                      </div>
                      <div className="cards">
                        {sections
                          .slice(1, 4)
                          .map(({ name, icon: Icon, phase }) => (
                            <button
                              key={name}
                              className="glass card"
                              aria-pressed={selected === name}
                              onClick={() => navigate(name)}
                            >
                              <Icon />
                              <ArrowUpRight size={17} />
                              <h3>{name}</h3>
                              <small>
                                {phase <= 6 ? "Available" : "Phase 0" + phase}
                              </small>
                            </button>
                          ))}
                      </div>
                    </div>
                  </>
                )}
                {(open ||
                  (!session &&
                    ["Comms", "Calls", "Arena", "Copilot", "Worlds"].includes(
                      selected,
                    ))) && (
                  <Panel className="account">
                    {loading ? (
                      <p>Checking session…</p>
                    ) : user ? (
                      <>
                        <div className="eyebrow">
                          <UserRound size={16} /> My account
                        </div>
                        <h2>Welcome, {live.inbox?.me.name ?? user.name}</h2>
                        <Status online>Signed in</Status>
                        <Stat
                          label="Member since"
                          value={user.createdAt.slice(0, 10)}
                        />
                        <Stat label="Mode" value={mode} />
                        <button
                          className="primary"
                          onClick={async () => {
                            try {
                              await request("logout", {});
                              try {
                                sessionStorage.removeItem(
                                  "orbit-outbox:" + user.id,
                                );
                                if (
                                  localStorage.getItem("orbit-alert:" + user.id)
                                ) {
                                  localStorage.removeItem(
                                    "orbit-alert:" + user.id,
                                  );
                                  const reg =
                                    await navigator.serviceWorker?.getRegistration();
                                  const subscription =
                                    await reg?.pushManager?.getSubscription();
                                  if (subscription)
                                    await subscription.unsubscribe();
                                }
                              } catch {
                                console.warn(
                                  "Could not clear browser preferences",
                                );
                              }
                              enter(null);
                              setError("");
                            } catch {
                              setError("Could not sign out. Try again.");
                            }
                          }}
                        >
                          Sign out <LogOut size={16} />
                        </button>
                        {error && <p role="alert">{error}</p>}
                      </>
                    ) : (
                      <Access
                        enter={(s) => {
                          enter(s);
                          if (
                            [
                              "Comms",
                              "Calls",
                              "Arena",
                              "Copilot",
                              "Worlds",
                            ].includes(selected)
                          )
                            setOpen(false);
                        }}
                      />
                    )}
                  </Panel>
                )}
              </main>
              {session && (
                <CallOverlay calls={calls} rooms={live.inbox?.rooms ?? []} />
              )}
            </CallContext.Provider>
          </ArenaProvider>
        </Assistant>
      </div>
    </MotionConfig>
  );
}
export default function Page() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Dashboard />
    </QueryClientProvider>
  );
}
