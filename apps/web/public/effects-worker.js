let model, mode;
const w = 640,
  h = 360;
const canvas = new OffscreenCanvas(w, h),
  c = canvas.getContext("2d");
async function prepare(name) {
  mode = name;
  if (mode === "Mono") return;
  const { FilesetResolver, FaceLandmarker, ImageSegmenter } =
    await import("/vision/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks("/vision/wasm");
  const face = mode === "Avatar" || mode === "Glasses";
  const opts = {
    baseOptions: {
      modelAssetPath: face ? "/vision/face.task" : "/vision/mask.tflite",
    },
    runningMode: "VIDEO",
  };
  model = face
    ? await FaceLandmarker.createFromOptions(files, {
        ...opts,
        numFaces: 1,
        outputFaceBlendshapes: true,
      })
    : await ImageSegmenter.createFromOptions(files, {
        ...opts,
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
}
function sky() {
  const gradient = c.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, "#371759");
  gradient.addColorStop(1, "#064051");
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  for (let i = 1; i < 85; i++) {
    c.fillStyle = "#fff9";
    c.fillRect((i * 71) % w, (i * i * 17) % h, 2, 2);
  }
}
function oval(x, y, a, b, color) {
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function portrait(frame, time) {
  const data = model.detectForVideo(frame, time),
    points = data.faceLandmarks[0];
  if (mode === "Glasses") {
    c.drawImage(frame, 0, 0, w, h);
    if (points) {
      const l = points[33],
        r = points[263];
      c.save();
      c.translate(((l.x + r.x) * w) / 2, ((l.y + r.y) * h) / 2);
      c.rotate(Math.atan2((r.y - l.y) * h, (r.x - l.x) * w));
      const a = Math.abs(r.x - l.x) * w * 0.31;
      c.fillStyle = "#80faff";
      c.fillRect(-a, -3, 2 * a, 6);
      for (const x of [-a * 1.15, a * 1.15]) {
        oval(x, 0, a, a * 0.8, "#80faff");
        oval(x, 0, a * 0.89, a * 0.69, "#0e103a");
        oval(x - a * 0.4, -a * 0.25, a * 0.17, a * 0.1, "white");
      }
      c.restore();
    }
    return;
  }
  sky();
  const score = (name) =>
    data.faceBlendshapes[0]?.categories.find((v) => v.categoryName === name)
      ?.score ?? 0;
  c.save();
  c.translate(w / 2 + ((points?.[1].x ?? 0.5) - 0.5) * 220, h / 2);
  oval(0, 0, 126, 114, "#70edeb");
  oval(0, 0, 110, 90, "#171935");
  for (const side of [-1, 1])
    oval(
      side * 47,
      -14,
      14,
      2 + 20 * (1 - score(side < 0 ? "eyeBlinkLeft" : "eyeBlinkRight")),
      "#98ffff",
    );
  oval(
    0,
    39,
    17 + score("mouthSmileLeft") * 30,
    4 + score("jawOpen") * 30,
    "#ff95ba",
  );
  c.restore();
}
function background(frame, time) {
  model.segmentForVideo(frame, time, ({ confidenceMasks }) => {
    const mask = confidenceMasks[0],
      pixels = mask.getAsFloat32Array(),
      layer = new OffscreenCanvas(mask.width, mask.height),
      ctx = layer.getContext("2d"),
      image = ctx.createImageData(mask.width, mask.height);
    for (let i = 0; i < pixels.length; i++)
      image.data[i * 4 + 3] = 255 * pixels[i];
    ctx.putImageData(image, 0, 0);
    c.drawImage(frame, 0, 0, w, h);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(layer, 0, 0, w, h);
    c.globalCompositeOperation = "destination-over";
    if (mode === "Blur") {
      c.filter = "blur(16px)";
      c.drawImage(frame, -32, -32, w + 64, h + 64);
    } else sky();
  });
}
self.onmessage = async ({ data: { name, frame } }) => {
  try {
    if (name) {
      await prepare(name);
      self.postMessage("ready");
      return;
    }
    c.save();
    if (mode === "Mono") {
      c.filter = "grayscale(1)";
      c.drawImage(frame, 0, 0, w, h);
    } else if (mode === "Avatar" || mode === "Glasses")
      portrait(frame, performance.now());
    else background(frame, performance.now());
    c.restore();
    const result = canvas.transferToImageBitmap();
    self.postMessage(result, [result]);
  } catch (e) {
    console.error(e.message);
    self.postMessage("failed");
  } finally {
    frame?.close();
  }
};
