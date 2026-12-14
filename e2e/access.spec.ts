import { test, expect } from "@playwright/test";
const phone = () => "+1555" + Math.floor(1000000 + Math.random() * 9000000);
test("sign in, restore a session and sign out", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Phone number").fill(phone());
  await page.getByRole("button", { name: "Get test code" }).click();
  const code = await page.locator("output").innerText();
  await page.getByLabel("Verification code").fill(code.slice(-6));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByText("Signed in", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Arena" })
    .click();
  await expect(page.getByLabel("Opponent")).toHaveValue("easy");
  await page.getByRole("button", { name: "Play bot", exact: true }).click();
  await page.getByLabel("Cell 5", { exact: true }).click();
  await expect(page.getByLabel("Cell 5", { exact: true })).toHaveText("X");
  await expect(page.locator('.xo [data-mark="O"]')).toHaveCount(1);
  await page.getByText("All matches", { exact: true }).click();
  await page.locator('[data-game="sketch"]').click();
  await expect(
    page.getByRole("button", { name: "Open Comms", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Phone number")).toBeVisible();
});
test("mobile preferences persist without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByLabel("Display settings").click();
  await page.getByRole("combobox").selectOption("Study");
  await page.getByLabel("Lite mode").check();
  await page.reload();
  await expect(page.locator(".shell")).toHaveAttribute("data-mode", "Study");
  await expect(page.locator(".shell")).toHaveAttribute("data-lite", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
test("reject cross-origin submissions, OTP replay and old refresh cookies", async ({
  request,
}) => {
  const headers = { "x-orbit": "1", origin: "http://localhost:3000" };
  const number = phone();
  const data = { phone: number };
  expect(
    (
      await request.post("/api/auth/challenge", {
        data,
        headers: { ...headers, origin: "https://invalid.example" },
      })
    ).status(),
  ).toBe(403);
  const { devCode } = await (
    await request.post("/api/auth/challenge", { headers, data })
  ).json();
  const verify = () =>
    request.post("/api/auth/verify", {
      headers,
      data: { ...data, code: devCode },
    });
  const login = await verify();
  expect(login.ok()).toBe(true);
  const { token } = await login.json();
  const cookie = login.headers()["set-cookie"].split(";")[0];
  const me = () =>
    request.get("/api/users/me", {
      headers: { Authorization: "Bearer " + token },
    });
  expect((await me()).status()).toBe(200);
  expect((await verify()).status()).toBe(401);
  expect(
    (await request.post("/api/auth/refresh", { headers, data: {} })).status(),
  ).toBe(200);
  expect(
    (
      await request.post("/api/auth/refresh", {
        headers: { ...headers, cookie },
        data: {},
      })
    ).status(),
  ).toBe(401);
  await request.post("/api/auth/logout", { headers, data: {} });
  expect((await me()).status()).toBe(401);
});

test("planet rotates, pauses and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const surface = page.locator(".hero canvas");
  const sample = () =>
    surface.evaluate((el: HTMLCanvasElement) =>
      Array.from(el.getContext("2d")!.getImageData(128, 192, 128, 1).data),
    );
  await expect.poll(async () => (await sample()).some(Boolean)).toBe(true);
  const start = await sample();
  await expect.poll(sample).not.toEqual(start);
  const box = (await surface.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const center = await sample();
  await page.mouse.move(box.x + box.width * 0.68, box.y + box.height / 2);
  await expect.poll(sample).not.toEqual(center);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(sample).toEqual(center);
  await page.mouse.move(0, 0);
  await expect.poll(sample).not.toEqual(center);
  await page.getByLabel("Pause animation").click();
  const resume = page.getByLabel("Resume animation");
  await expect(resume).toBeVisible();
  const paused = await sample();
  await page.waitForTimeout(250);
  expect(await sample()).toEqual(paused);
  await resume.click();
  await expect.poll(sample).not.toEqual(paused);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByLabel("Pause animation")).toBeHidden();
  await page.waitForTimeout(100);
  const still = await sample();
  await page.waitForTimeout(250);
  expect(await sample()).toEqual(still);
});
