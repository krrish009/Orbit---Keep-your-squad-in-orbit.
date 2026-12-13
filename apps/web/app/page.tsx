"use client";
import { useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  Aperture,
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
import { motion, MotionConfig } from "framer-motion";
import { Panel, Rail, Stat, Status } from "@orbit/ui";
import { Session, type User } from "@orbit/shared-types";
import { Access, request } from "./access";
import { usePreferences, modes } from "./preferences";
import { OrbitMap } from "./OrbitMap";
import "./dashboard.css";
import "./mobile.css";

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
    description: "Invite your squad to play Tic-Tac-Toe, Ludo and Chess.",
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
  const [selected, select] = useState("Home");
  const [open, setOpen] = useState(true);
  const [settings, show] = useState(false);
  const [user, enter] = useState<User | null>(null);
  const [loading, load] = useState(true);
  const [error, setError] = useState("");
  const { mode, lite, change } = usePreferences();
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
    void usePreferences.persist.rehydrate();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/sw.js")
        .catch(() => console.warn("Offline fallback unavailable"));
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const data = Session.parse(await request("refresh", {}));
        if (!controller.signal.aborted) enter(data.user);
      } catch {
        if (!controller.signal.aborted) enter(null);
      } finally {
        if (!controller.signal.aborted) load(false);
      }
    };
    const id = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 540000);
    return () => {
      controller.abort();
      clearTimeout(id);
      clearInterval(timer);
    };
  }, []);
  const active = sections.find((s) => s.name === selected) ?? sections[0];
  return (
    <MotionConfig reducedMotion={lite ? "always" : "user"}>
      <div className="shell" data-mode={mode} data-lite={lite}>
        <header>
          <button className="logo" onClick={() => select("Home")}>
            <Orbit size={34} />
            ORBIT
          </button>
          <div className="tools">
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
                <button aria-label="Close settings" onClick={() => show(false)}>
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
        <main>
          <Rail items={sections} active={selected} select={select} />
          <div className="center">
            <Panel className="hero brackets">
              <OrbitMap />
              <motion.div
                className="copy"
                key={active.name}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="eyebrow">
                  <Aperture size={16} />{" "}
                  {active.phase
                    ? "Planned · Phase 0" + active.phase
                    : "Mission control"}
                </div>
                <h1>
                  {active.phase ? (
                    active.name
                  ) : (
                    <>
                      Keep your
                      <br />
                      squad in
                      <br />
                      <em>orbit.</em>
                    </>
                  )}
                </h1>
                <p className={active.phase ? "preview" : ""}>
                  {active.description}
                </p>
                {active.phase > 0 && (
                  <button className="back" onClick={() => select("Home")}>
                    ← Back to home
                  </button>
                )}
              </motion.div>
              <div className="telemetry">
                <small>SYS / 0{active.phase}</small>
                <span />
                <small>ORBIT &nbsp; // &nbsp; 01</small>
              </div>
            </Panel>
            <div className="section-title">
              <h3>Explore Orbit</h3>
              <small>Roadmap</small>
            </div>
            <div className="cards">
              {sections.slice(1, 4).map(({ name, icon: Icon, phase }) => (
                <button
                  key={name}
                  className="glass card"
                  aria-pressed={selected === name}
                  onClick={() => select(name)}
                >
                  <Icon />
                  <ArrowUpRight size={17} />
                  <h3>{name}</h3>
                  <small>Phase 0{phase}</small>
                </button>
              ))}
            </div>
          </div>
          {open && (
            <Panel className="account">
              {loading ? (
                <p>Checking session…</p>
              ) : user ? (
                <>
                  <div className="eyebrow">
                    <UserRound size={16} /> My account
                  </div>
                  <h2>Welcome, {user.name}</h2>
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
                <Access enter={enter} />
              )}
            </Panel>
          )}
        </main>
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
