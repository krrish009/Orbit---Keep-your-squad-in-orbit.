import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { readable } from "./live";
export function Alerts({
  token,
  id,
  warn,
}: {
  token: string;
  id: string;
  warn: (v: string) => void;
}) {
  const key = "orbit-alert:" + id;
  const [mode, set] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    set(localStorage.getItem(key) ?? "");
  }, [key]);
  async function toggle() {
    wait(true);
    try {
      if (!("Notification" in window && "serviceWorker" in navigator))
        throw Error("This browser does not support notifications.");
      if (!mode && (await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications in browser settings.");
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const { key: publicKey } = await (await fetch("/api/push")).json();
      let status = mode ? "" : "Tab alerts";
      if (publicKey && reg.pushManager) {
        const subscription =
          (await reg.pushManager.getSubscription()) ??
          (!mode
            ? await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: publicKey,
              })
            : null);
        if (subscription) {
          const response = await fetch("/api/push", {
            method: "POST",
            headers: {
              "x-orbit": "1",
              "content-type": "application/json",
              Authorization: "Bearer " + token,
            },
            body: JSON.stringify({ ...subscription.toJSON(), remove: !!mode }),
          });
          if (!response.ok) throw Error("Push registration failed.");
          if (mode) await subscription.unsubscribe();
          else status = "Push alerts";
        }
      }
      localStorage.setItem(key, status);
      set(status);
    } catch (e) {
      warn(readable(e));
    } finally {
      wait(false);
    }
  }
  return (
    <button disabled={busy} onClick={toggle}>
      {mode ? <Bell /> : <BellOff />}
      {mode || "Enable alerts"}
    </button>
  );
}
