import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { Rejected } from "../chat/gateway";

export function credentials(env: NodeJS.ProcessEnv = process.env) {
  const dev =
    env.NODE_ENV !== "production" &&
    (env.AUTH_MODE ?? "development") === "development";
  const url = env.LIVEKIT_URL || (dev ? "ws://127.0.0.1:7880" : "");
  const key = env.LIVEKIT_API_KEY || (dev ? "devkey" : "");
  const secret = env.LIVEKIT_API_SECRET || (dev ? "secret" : "");
  if (
    !key ||
    !secret ||
    !/^wss?:\/\//.test(url) ||
    (!dev && (!url.startsWith("wss://") || secret === "secret"))
  )
    throw new Rejected("Calls require a configured LiveKit server.");
  return { url, key, secret };
}
export function roomName(id: string) {
  return "orbit-" + id;
}
export async function ticket(
  id: string,
  identity: string,
  name: string,
  publish = true,
) {
  const { key, secret, url } = credentials();
  const token = new AccessToken(key, secret, { identity, name, ttl: 60 });
  token.addGrant({
    room: roomName(id),
    roomJoin: true,
    canPublish: publish,
    canSubscribe: true,
    canPublishData: true,
  });
  return { url, token: await token.toJwt() };
}
export async function closeMedia(id: string, participant?: string) {
  const { key, secret, url } = credentials();
  const service = new RoomServiceClient(
    url.replace(/^ws/, "http"),
    key,
    secret,
    { requestTimeout: 4 },
  );
  if (participant) await service.removeParticipant(roomName(id), participant);
  else await service.deleteRoom(roomName(id));
}
export async function setSpeaker(call: string, user: string, publish: boolean) {
  const { key, secret, url } = credentials();
  const service = new RoomServiceClient(
    url.replace(/^ws/, "http"),
    key,
    secret,
    { requestTimeout: 4 },
  );
  await service.updateParticipant(roomName(call), user, {
    permission: {
      canSubscribe: true,
      canPublish: publish,
      canPublishData: true,
    },
  });
}
