try {
  await import("./vision.mjs");
} catch {
  console.warn(
    "Camera models unavailable. Run pnpm vision to retry. Starting Orbit without face and background effects.",
  );
}
