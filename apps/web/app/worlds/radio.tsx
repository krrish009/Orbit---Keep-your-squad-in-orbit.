import { useEffect, useState } from "react";
import { VoicePass, type Crowd } from "@orbit/shared-types";
import { Sound } from "../calls/tile";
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
  const [, refresh] = useState(0);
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
      const update = () => {
        if (live) refresh((n) => n + 1);
      };
      r.on(RoomEvent.TrackSubscribed, update);
      r.on(RoomEvent.TrackUnsubscribed, update);
      r.on(RoomEvent.ParticipantDisconnected, update);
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

    return () => {
      live = false;
      void connection?.disconnect();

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
      {on &&
        session &&
        people
          .filter((p) => p.near && p.id !== user)
          .map((p) => {
            const peer = session.remoteParticipants.get(p.id);
            return peer ? <Sound key={peer.sid} participant={peer} /> : null;
          })}
      {note && <small>{note}</small>}
    </>
  );
}
