import { useEffect, useRef, useState } from "react";
import { VoicePass, type Crowd } from "@orbit/shared-types";
import type { Room } from "livekit-client";
import type { Live } from "../comms/live";
export function Radio({
  room,
  request,
  people,
  user,
}: {
  room: string;
  request: Live["request"];
  people: Crowd;
  user: string;
}) {
  const [on, toggle] = useState(false),
    [note, status] = useState("");
  const [session, set] = useState<Room>();
  const list = people
    .filter((p) => p.near && p.id !== user)
    .map((p) => p.id)
    .sort()
    .join(",");
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    let live = true,
      connection: Room | undefined;
    async function join() {
      status("Connecting…");
      const [{ Room, RoomEvent }, pass] = await Promise.all([
        import("livekit-client"),
        request({ op: "world", action: "voice", room }).then((x) =>
          VoicePass.parse(x),
        ),
      ]);
      if (!live) return;
      const r = (connection = new Room());
      r.on(RoomEvent.TrackSubscribed, (t) => {
        if (live) holder.current?.append(t.attach());
      });
      r.on(RoomEvent.TrackUnsubscribed, (t) =>
        t.detach().forEach((e) => e.remove()),
      );
      r.on(RoomEvent.Disconnected, () => {
        if (live) {
          toggle(false);
          status("Voice disconnected");
        }
      });
      await r.connect(pass.url, pass.token, { autoSubscribe: false });
      if (!live) return void r.disconnect();
      r.localParticipant.setTrackSubscriptionPermissions(false, []);
      await r.localParticipant.setMicrophoneEnabled(true);
      if (!live) return void r.disconnect();
      status("");
      set(r);
    }
    void join().catch(() => {
      if (live) {
        status("Voice unavailable. Check microphone and LiveKit.");
        toggle(false);
      }
    });
    const el = holder.current;
    return () => {
      live = false;
      void connection?.disconnect();
      el?.replaceChildren();
      set(undefined);
    };
  }, [on, room, request]);
  useEffect(() => {
    if (!session) return;
    const ids = list ? list.split(",") : [];
    session.localParticipant.setTrackSubscriptionPermissions(
      false,
      ids.map((participantIdentity) => ({
        participantIdentity,
        allowAll: true,
      })),
    );
    function sync() {
      session?.remoteParticipants.forEach((p) =>
        p.audioTrackPublications.forEach((t) => {
          const hear = ids.includes(p.identity);
          if (t.isDesired !== hear) t.setSubscribed(hear);
        }),
      );
    }
    sync();
    const timer = setInterval(sync, 500);
    return () => clearInterval(timer);
  }, [session, list]);
  return (
    <>
      <button
        aria-pressed={on}
        onClick={() => {
          status("");
          toggle(!on);
        }}
      >
        {on ? "Leave voice" : "Join proximity voice"}
      </button>
      <div ref={holder} />
      {note && <small>{note}</small>}
    </>
  );
}
