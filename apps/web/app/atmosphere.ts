// Longitude wraps at the texture seam. Both dimensions are powers of two.
const width = 1024,
  height = 256;
const tau = 2 * Math.PI;
function cloudMap() {
  const map = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = (tau * x) / width;
      const wave =
        Math.sin(3 * u + 17 * v) +
        0.55 * Math.sin(7 * u - 35 * v) +
        0.18 * Math.sin(16 * u + 60 * v);
      const fold =
        v + 0.019 * wave + 0.006 * Math.sin(6 * u + 64 * v + wave * 2);
      const turbulence =
        fold +
        0.003 * Math.sin(18 * u + 94 * fold) +
        0.001 * Math.sin(43 * u + 160 * fold);
      const storm = Math.exp(
        -9 * (1 - Math.cos(u - 1.15)) - 590 * (v - 0.57) ** 2,
      );
      const shade =
        0.48 * Math.sin(79 * turbulence + storm * 4) +
        0.26 * Math.sin(167 * turbulence + wave) +
        0.19 * Math.sin(330 * turbulence) +
        0.09 * Math.sin(730 * turbulence) +
        storm * 0.85;
      const alpha = Math.min(130, Math.floor(Math.abs(shade) * 112));
      map[y * width + x] = (alpha << 24) | (shade > 0 ? 0xffd2ae : 0x4a101e);
    }
  }
  return map;
}

export function createAtmosphere(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = canvas.width;
  const image = ctx.createImageData(size, size);
  const pixels = new Uint32Array(image.data.buffer);
  const lookup = new Int32Array(pixels.length).fill(-1);
  const map = cloudMap();
  // Inverse orthographic projection keeps the cloud speeds natural at the limb.
  for (let y = 0; y < size; y++) {
    const dy = (2 * (y + 0.5)) / size - 1;
    const radius = Math.sqrt(1 - dy * dy);
    for (let x = 0; x < size; x++) {
      const dx = (2 * (x + 0.5)) / size - 1;
      if (Math.abs(dx) > radius) continue;
      const z = Math.sqrt(Math.max(0, radius * radius - dx * dx));
      const longitude = Math.atan2(dx, 0.977 * z + 0.213 * dy);
      const latitude = Math.asin(0.977 * dy - 0.213 * z);
      const row = Math.min(
        height - 1,
        Math.floor((0.5 + latitude / Math.PI) * height),
      );
      lookup[y * size + x] =
        row * width + Math.floor((0.5 + longitude / tau) * width);
    }
  }
  let frame = 0,
    rotation = 0,
    target = 0,
    steering = false,
    last = 0,
    visible = false,
    running = false;
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (last && now - last < 1000 / 30 - 1) return;
    const dt = last ? Math.min(100, now - last) : 0;
    if (!steering) target += dt / 27000;
    const gap = target - rotation;
    if (steering && gap === 0) {
      last = now;
      return;
    }
    rotation += Math.abs(gap) < 0.0004 ? gap : gap * (1 - Math.exp(-dt / 62));
    last = now;
    paint();
  }
  function paint() {
    const offset = Math.round(rotation * width);
    for (let i = 0; i < pixels.length; i++) {
      const sample = lookup[i];
      if (sample >= 0)
        pixels[i] =
          map[(sample & ~(width - 1)) | ((sample - offset) & (width - 1))];
    }
    ctx!.putImageData(image, 0, 0);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (running && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  paint();
  return {
    setRunning(value: boolean) {
      running = value;
      if (!running) steering = false;
      sync();
    },
    steer(turns: number | null) {
      if (!running) return;
      if (turns === null) {
        steering = false;
        return;
      }
      if (!steering) target = rotation;
      steering = true;
      target += turns;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    },
  };
}
