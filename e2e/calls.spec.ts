import { test, expect, type Page } from "@playwright/test";
import { member } from "./member";
const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click({ timeout: 20000 });
test(
  process.env.ORBIT_TEST_UNAVAILABLE === "1"
    ? "recover from unavailable LiveKit"
    : "invite, answer, exchange real media, react and hang up",
  async ({ browser }) => {
    test.setTimeout(120000);
    const a = await browser.newPage(),
      b = await browser.newPage({ viewport: { width: 390, height: 844 } });
    for (const page of [a, b]) {
      await page.context().grantPermissions(["camera", "microphone"], {
        origin: "http://localhost:3000",
      });
      page.on("console", (entry) => {
        const msg = entry.text();
        if (
          /Media connection error|ICE failed|could not connect|rtc connection/i.test(
            msg,
          ) &&
          !/token|secret|eyJ/.test(msg)
        )
          console.log(msg.slice(0, 175));
      });
      page.on("pageerror", (e) =>
        console.log(e.name, e.message.split("?")[0].slice(0, 100)),
      );
    }
    try {
      const code = await member(a, "Asha");
      await member(b, "Dev");
      await b.getByLabel("Squad code").fill(code);
      await click(b, "Send invite");
      await click(a, "Accept");
      await click(a, "Message Dev");
      await click(b, "Close panel");
      await click(a, "Video call Dev");
      if (process.env.ORBIT_TEST_UNAVAILABLE === "1") {
        await expect(a.locator(".call-issue")).toBeVisible({ timeout: 30000 });
        await click(a, "Dismiss call error");
        await click(a, "Calls");
        await expect(a.getByText(/Outgoing/)).toBeVisible();
        return;
      }
      await click(b, "Answer");
      for (const page of [a, b]) {
        await expect(page.locator(".participant")).toHaveCount(2, {
          timeout: 25000,
        });
        await expect(page.locator("audio[data-speaker]")).toHaveCount(1);
        const remote = page.locator(".participant[data-local=false] video");
        await expect(remote).toHaveCount(1);
        await expect
          .poll(
            () => remote.evaluate((e) => (e as HTMLVideoElement).videoWidth),
            { timeout: 20000 },
          )
          .toBeGreaterThan(0);
      }
      await click(a, "Call studio");
      await a.getByLabel("Shared mode").selectOption("Chill");
      await expect(b.locator(".call-stage")).toHaveAttribute(
        "data-mode",
        "Chill",
        { timeout: 16000 },
      );
      await a.getByLabel("Poll question").fill("One more game?");
      await click(a, "Start poll");
      await click(b, "Call studio");
      await b.locator(".vote").first().click({ timeout: 16000 });
      await expect(a.locator(".vote").first()).toHaveText("Yes 1", {
        timeout: 16000,
      });
      await click(a, "Close poll");
      for (const page of [a, b]) await click(page, "Close studio");
      await click(a, "In-call games");
      await expect(a.locator(".arena.compact")).toBeVisible();
      await a.getByText("Invite to play", { exact: true }).click();
      await click(b, "In-call games");
      await b.locator(".match-row").first().click();
      await b.getByText("Join game", { exact: true }).click();
      await a.getByLabel("Cell 5", { exact: true }).click();
      await expect(b.getByLabel("Cell 5", { exact: true })).toHaveText("X");
      await expect(a.locator("audio[data-speaker]")).toHaveCount(1);
      await click(a, "In-call games");
      await click(b, "In-call games");
      await click(a, "Mute");
      await expect(a.getByLabel("Unmute", { exact: true })).toBeVisible();
      await click(a, "Unmute");
      await click(b, "Raise hand");
      await expect(a.getByLabel("Hand raised")).toBeVisible();
      await click(a, "Reactions");
      await a.locator(".reaction-picker button").first().click();
      await expect(b.locator(".call-bursts")).toContainText("Asha");
      await click(a, "Bubbles");
      await expect(a.locator(".call-grid")).toHaveAttribute(
        "data-layout",
        "Bubbles",
      );
      await click(a, "Spotlight");
      await click(a, "Share screen");
      await expect(
        b.locator(".participant[data-screen=true] video"),
      ).toHaveCount(1, { timeout: 18000 });
      await click(a, "Draw on share");
      await a.locator(".ink").click();
      await expect(b.locator(".ink line").first()).toBeAttached();
      await click(a, "Stop sharing");
      await click(a, "Low data");
      await expect(a.locator(".low-label")).toBeVisible();
      await click(a, "End call");
      await expect(b.locator(".call-stage")).toHaveCount(0);
      await click(a, "Calls");
      await expect(a.getByText(/Outgoing · ended/)).toBeVisible();
      await click(a, "Voice call Dev");
      await click(b, "Answer");
      await expect(a.locator("audio[data-speaker]")).toHaveCount(1, {
        timeout: 20000,
      });
      await expect(a.locator(".participant video")).toHaveCount(0);
      await click(b, "End call");
      await expect(a.locator(".call-stage")).toHaveCount(0);
      await click(a, "Host stage Dev");
      await click(b, "Answer");
      await expect(b.getByLabel("Unmute", { exact: true })).toBeDisabled({
        timeout: 20000,
      });
      await click(a, "Call studio");
      await a.getByRole("button", { name: /Allow to speak/ }).click();
      await expect(b.getByLabel("Unmute", { exact: true })).toBeEnabled({
        timeout: 15000,
      });
      await click(a, "Close studio");
      await click(a, "End call");
      for (const page of [a, b]) {
        await page
          .getByRole("navigation")
          .getByRole("button", { name: "Worlds" })
          .click();
        await click(page, "Join proximity voice");
      }
      await expect(a.locator(".worlds audio")).toHaveCount(1, {
        timeout: 20000,
      });
      await b.locator(".sector").click({ position: { x: 34, y: 32 } });
      await expect(a.locator('.walker[data-near="false"]')).toHaveCount(1);
      await expect(a.locator(".worlds audio")).toHaveCount(0, {
        timeout: 12000,
      });
      await b.locator(".sector").click();
      await expect(a.locator('.walker[data-near="true"]')).toHaveCount(2);
      await expect(a.locator(".worlds audio")).toHaveCount(1, {
        timeout: 16000,
      });
    } catch (error) {
      for (const page of [a, b])
        console.log(
          await page
            .locator(".call-stage,.incoming,.call-issue")
            .allTextContents(),
        );
      throw error;
    } finally {
      await a.close();
      await b.close();
    }
  },
);
