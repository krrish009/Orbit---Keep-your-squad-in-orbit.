import ws from "k6/ws";
import { Trend, Counter } from "k6/metrics";
import { check } from "k6";
const delay = new Trend("delivery_ms", true),
  received = new Counter("peer_messages");
export const options = {
  scenarios: {
    chat: {
      executor: "per-vu-iterations",
      vus: 2,
      iterations: 1,
      maxDuration: "45s",
    },
  },
  thresholds: {
    delivery_ms: ["p(95)<300"],
    peer_messages: ["count>=38"],
    checks: ["rate==1"],
  },
};
export default function () {
  const token = __VU === 1 ? __ENV.FIRST : __ENV.SECOND,
    room = __ENV.ROOM;
  const seen = new Set();
  const response = ws.connect(
    "ws://localhost:3000/api/live?EIO=4&transport=websocket",
    { headers: { Origin: "http://localhost:3000" } },
    (socket) => {
      function send(i, action) {
        socket.send("42" + i + JSON.stringify(["comms", { ...action, room }]));
      }
      socket.on("message", (frame) => {
        if (frame.startsWith("0"))
          socket.send("40" + JSON.stringify({ token }));
        else if (frame === "2") socket.send("3");
        else if (frame.startsWith("40")) {
          let sent = 0;
          socket.setInterval(() => {
            if (sent >= 20) return;
            sent++;
            const client =
              "e51a1101-2bd4-4a34-9aad-" +
              String(__VU * 1000 + sent).padStart(12, "0");
            send(1, {
              op: "message:send",
              client,
              body: __VU + "-" + Date.now(),
            });
          }, 500);
          socket.setTimeout(() => socket.close(), 12500);
        } else if (frame.startsWith("42")) {
          const [name, info] = JSON.parse(frame.slice(2));
          if (name === "change" && info.event === "message:new")
            send(2, { op: "history" });
        } else if (frame.startsWith("43")) {
          const [ack] = JSON.parse(frame.slice(3));
          check(ack, { "command accepted": (v) => v.ok });
          if (frame[2] === "2" && ack.ok)
            for (const m of ack.value) {
              if (seen.has(m.id) || m.body.startsWith(__VU + "-")) continue;
              seen.add(m.id);
              received.add(1);
              delay.add(Date.now() - Number(m.body.split("-")[1]));
            }
        }
      });
      socket.setTimeout(() => socket.close(), 18000);
    },
  );
  check(response, { "socket upgrade": (r) => r && r.status === 101 });
}
