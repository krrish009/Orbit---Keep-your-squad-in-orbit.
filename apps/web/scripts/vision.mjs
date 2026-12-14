import { mkdir, cp, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const dir = "public/vision/";
await mkdir(dir, { recursive: true });
for (const item of ["vision_bundle.mjs", "wasm"])
  await cp("node_modules/@mediapipe/tasks-vision/" + item, dir + item, {
    recursive: true,
  });
for (const [file, path, digest] of [
  [
    "mask.tflite",
    "image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite",
    "191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b",
  ],
  [
    "face.task",
    "face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
  ],
]) {
  const valid = (data) =>
    createHash("sha256").update(data).digest("hex") === digest;
  if (valid(await readFile(dir + file).catch(() => Buffer.alloc(0)))) continue;
  const response = await fetch(
    "https://storage.googleapis.com/mediapipe-models/" + path,
    {
      signal: AbortSignal.timeout(
        process.argv[1].endsWith("prepare-dev.mjs") ? 9000 : 60000,
      ),
    },
  );
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok || !valid(bytes)) throw Error("Cannot verify " + file);
  await writeFile(dir + file, bytes);
}
