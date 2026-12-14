import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
const base = new URL(process.argv[2] || "http://localhost:3000");
if (base.protocol !== "https:" && base.hostname !== "localhost")
  throw Error("Use a deployed HTTPS origin or localhost.");
const output = resolve("dist", "orbit-pwa");
await mkdir(output, { recursive: true });
const response = await fetch(new URL("/manifest.webmanifest", base));
if (!response.ok) throw Error("Start Orbit before packaging.");
const manifest = await response.json();
for (const size of [192, 512]) {
  const icon = manifest.icons.find((i) => i.sizes === size + "x" + size);
  const bytes = Buffer.from(
    await (await fetch(new URL(icon.src, base))).arrayBuffer(),
  );
  if (
    bytes.toString("ascii", 1, 4) !== "PNG" ||
    bytes.readUInt32BE(16) !== size ||
    bytes.readUInt32BE(20) !== size
  )
    throw Error("Invalid icon");
  await writeFile(resolve(output, "icon-" + size + ".png"), bytes);
}
await writeFile(
  resolve(output, "manifest.webmanifest"),
  JSON.stringify(manifest, null, 2),
);
await writeFile(resolve(output, "origin.txt"), base.origin);
if (process.argv.includes("--android")) {
  if (base.protocol !== "https:")
    throw Error("Android packaging requires your public HTTPS origin");
  const run = (args) => {
    const result = spawnSync("bubblewrap", args, {
      cwd: output,
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    if (result.status) throw Error("Android packaging failed");
  };
  run(["init", "--manifest=" + base.origin + "/manifest.webmanifest"]);
  run(["build"]);
}
console.log("Verified install assets in " + output);
