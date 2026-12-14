import { useCallback, useEffect, useRef, useState } from "react";
import {
  CallList,
  Pass,
  type Admission,
  type Call,
  type CallMode,
} from "@orbit/shared-types";
import { type Live, readable } from "../comms/live";
export function useCalls(live: Live, user?: string) {
  const { connected, callRevision, request } = live;
  const [history, setHistory] = useState<Call[]>([]);
  const [pass, setPass] = useState<Admission>();
  const [issue, report] = useState("");
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const active = history.find((c) => c.id === pass?.id);
  const incoming = history.find(
    (c) => !c.ended && !c.joined && !c.dismissed && c.starter !== user,
  );
  const refresh = useCallback(async () => {
    if (!connected || !user) return;
    const index = ++sequence.current;
    try {
      const next = CallList.parse(await request({ op: "call:list" }));
      if (index !== sequence.current) return;
      setHistory(next);
      setPass((old) => {
        if (!old) return;
        const call = next.find((c) => c.id === old.id);
        if (call?.joined && !call.ended) return old;
      });
    } catch (e) {
      if (index === sequence.current) report(readable(e));
    }
  }, [connected, request, user]);
  useEffect(() => {
    setPass(undefined);
    setHistory([]);
    report("");
    return () => {
      sequence.current++;
    };
  }, [user]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, pass || incoming ? 5000 : 30000);
    return () => {
      clearInterval(timer);
      sequence.current++;
    };
  }, [refresh, callRevision, pass, incoming?.id]);
  useEffect(() => {
    if (!connected || !pass) return;
    const timer = setInterval(
      () =>
        void request({ op: "call:heartbeat", call: pass.id }).catch(
          () => void refresh(),
        ),
      20000,
    );
    return () => clearInterval(timer);
  }, [connected, pass, request, refresh]);
  const leave = useCallback(
    (reason?: string) => {
      if (!pass) return;
      setPass(undefined);
      if (reason) report(reason);
      void request({ op: "call:end", call: pass.id })
        .then(refresh)
        .catch((e) => report(reason || readable(e)));
    },
    [pass, refresh, request],
  );
  async function enter(
    target: { call: string } | { room: string; mode: CallMode },
  ) {
    if (busy || pass) return;
    setBusy(true);
    report("");
    try {
      const result = Pass.parse(
        await request(
          "call" in target
            ? { op: "call:join", ...target }
            : { op: "call:invite", ...target },
        ),
      );
      sequence.current++;
      setPass(result);
    } catch (e) {
      report(readable(e));
    } finally {
      setBusy(false);
    }
  }
  async function decline(call: string) {
    try {
      await request({ op: "call:decline", call });
      await refresh();
    } catch (e) {
      report(readable(e));
    }
  }
  return {
    request,
    callRevision,
    history,
    pass,
    active,
    incoming,
    issue,
    report,
    enter,
    leave,
    decline,
    busy: busy || !connected,
  };
}
export type Calls = ReturnType<typeof useCalls>;
