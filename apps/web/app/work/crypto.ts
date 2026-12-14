const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (s: string) =>
  Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
const utf = new TextEncoder();
export const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export function unlock(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key))
    throw Error("Paste a generated 64-character room key.");
  return crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, [
    "decrypt",
    "encrypt",
  ]);
}
const params = (room: string, sender: string, nonce: string) => ({
  name: "AES-GCM",
  iv: bytes(nonce),
  additionalData: utf.encode("Orbit-v1/" + room + "/" + sender),
});
export async function seal(
  key: CryptoKey,
  room: string,
  sender: string,
  text: string,
) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(12)));
  const cipher = await crypto.subtle.encrypt(
    params(room, sender, nonce),
    key,
    utf.encode(text),
  );
  return { nonce, ciphertext: hex(new Uint8Array(cipher)) };
}
export async function reveal(
  key: CryptoKey,
  room: string,
  p: { sender: string; nonce: string; ciphertext: string },
) {
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      params(room, p.sender, p.nonce),
      key,
      bytes(p.ciphertext),
    ),
  );
}
