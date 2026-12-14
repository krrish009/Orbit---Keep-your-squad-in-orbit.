import { useCallback, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  ConnectionQuality,
  Track,
  VideoPresets,
  type RemoteParticipant,
} from "livekit-client";
import { Gesture, type Admission, type Signal } from "@orbit/shared-types";
import { readable } from "../comms/live";
export type Burst = { id: number; icon: string; name: string };
export function useMedia(pass: Admission, leave: (reason?: string) => void) {
  const [room, setRoom] = useState<Room>();
  const [status, setStatus] = useState("Connecting");
  const [warning, warn] = useState("");
  const [low, setLow] = useState(false);
  const [hands, setHands] = useState<string[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [, render] = useState(0);
  const exit = useRef(leave);
  const count = useRef(0);
  useEffect(() => {
    exit.current = leave;
  }, [leave]);
  const act = useCallback(async (task: () => Promise<unknown>) => {
    warn("");
    try {
      await task();
    } catch (error) {
      warn(readable(error));
    }
  }, []);
  const display = useCallback((signal: Signal, id: string, name: string) => {
    if (signal.kind === "hand")
      setHands((prev) =>
        signal.up ? [...new Set([...prev, id])] : prev.filter((v) => v !== id),
      );
    else {
      const key = ++count.current;
      setBursts((prev) => [
        ...prev.slice(-5),
        { id: key, icon: signal.icon, name },
      ]);
      setTimeout(
        () => setBursts((prev) => prev.filter((v) => v.id !== key)),
        3200,
      );
    }
  }, []);
  useEffect(() => {
    let alive = true;
    const session = new Room({
      adaptiveStream: true,
      dynacast: true,
      publishDefaults: { simulcast: true },
      videoCaptureDefaults: { resolution: VideoPresets.h720.resolution },
    });
    const self = session.localParticipant;
    function update() {
      if (alive) render((n) => n + 1);
    }
    function receive(
      bytes: Uint8Array,
      sender?: RemoteParticipant,
      _kind?: unknown,
      topic?: string,
    ) {
      if (!sender || topic !== "orbit" || bytes.length > 256) return;
      try {
        const signal = Gesture.safeParse(
          JSON.parse(new TextDecoder().decode(bytes)),
        );
        if (signal.success)
          display(signal.data, sender.identity, sender.name || "Squad");
      } catch {
        return;
      }
    }
    session
      .on(RoomEvent.ParticipantConnected, update)
      .on(RoomEvent.ParticipantDisconnected, (p) => {
        setHands((old) => old.filter((id) => id !== p.identity));
        update();
      })
      .on(RoomEvent.TrackSubscribed, update)
      .on(RoomEvent.TrackUnsubscribed, update)
      .on(RoomEvent.LocalTrackPublished, update)
      .on(RoomEvent.LocalTrackUnpublished, update)
      .on(RoomEvent.ParticipantPermissionsChanged, update)
      .on(RoomEvent.TrackMuted, update)
      .on(RoomEvent.TrackUnmuted, update)
      .on(RoomEvent.ActiveSpeakersChanged, update)
      .on(RoomEvent.AudioPlaybackStatusChanged, update)
      .on(RoomEvent.DataReceived, receive)
      .on(RoomEvent.Reconnecting, () => setStatus("Reconnecting"))
      .on(RoomEvent.Reconnected, () => {
        setStatus("Connected");
        update();
      })
      .on(RoomEvent.Disconnected, () => {
        if (alive) exit.current("Disconnected from the call.");
      })
      .on(RoomEvent.ConnectionQualityChanged, (quality, p) => {
        if (p === self && quality === ConnectionQuality.Poor) setLow(true);
        update();
      });
    async function start() {
      try {
        await session.connect(pass.url, pass.token);
        if (!alive) {
          await session.disconnect();
          return;
        }
        setRoom(session);
        setStatus("Connected");
        try {
          if (pass.speaker) await self.setMicrophoneEnabled(true);
        } catch {
          if (alive) warn("Microphone unavailable. You can still listen.");
        }
        if (!alive) return;
        if (pass.mode === "video") {
          try {
            await self.setCameraEnabled(true);
          } catch {
            if (alive)
              warn("Camera unavailable. Check your device permissions.");
          }
        }
        if (!alive) await session.disconnect();
      } catch (error) {
        if (alive && error instanceof Error)
          console.warn(
            "Media connection error",
            error.name,
            error.message.split("?")[0].slice(0, 140),
          );
        if (alive)
          exit.current(
            "Could not connect to LiveKit. Check the call server and retry.",
          );
      }
    }
    const timer = setTimeout(start, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
      session.removeAllListeners();
      void session.disconnect();
    };
  }, [pass, display]);
  useEffect(() => {
    if (!room) return;
    if (low && room.localParticipant.isCameraEnabled)
      void act(() => room.localParticipant.setCameraEnabled(false));
    function sync() {
      if (!room) return;
      for (const participant of room.remoteParticipants.values())
        for (const pub of participant.videoTrackPublications.values())
          if (pub.source === Track.Source.Camera && pub.isSubscribed === low)
            pub.setSubscribed(!low);
    }
    sync();
    room
      .on(RoomEvent.TrackPublished, sync)
      .on(RoomEvent.ParticipantConnected, sync);
    return () => {
      room
        .off(RoomEvent.TrackPublished, sync)
        .off(RoomEvent.ParticipantConnected, sync);
    };
  }, [room, low, act]);
  function signal(value: Signal) {
    if (!room) return;
    const me = room.localParticipant;
    const bytes = new TextEncoder().encode(
      JSON.stringify(Gesture.parse(value)),
    );
    void act(async () => {
      await me.publishData(bytes, { reliable: true, topic: "orbit" });
      display(value, me.identity, "You");
    });
  }
  return {
    room,
    status,
    warning,
    warn,
    low,
    setLow,
    bursts,
    hands,
    act,
    signal,
  };
}
export type MediaState = ReturnType<typeof useMedia>;
