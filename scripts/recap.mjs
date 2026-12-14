import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
const [input, output] = process.argv.slice(2);
if (!input || !output?.endsWith(".mp4"))
  throw Error("Usage: node scripts/recap.mjs input.webm output.mp4");
const result = spawnSync(
  "ffmpeg",
  [
    "-nostdin",
    "-n",
    "-i",
    resolve(input),
    "-an",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    resolve(output),
  ],
  { stdio: "inherit" },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
