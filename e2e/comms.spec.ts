import { test, expect } from "@playwright/test";
import { member } from "./member";
test("two separate accounts exchange messages, reactions, files and group invitations", async ({
  browser,
}) => {
  test.setTimeout(100000);
  const a = await browser.newPage({ viewport: { width: 1380, height: 840 } });
  const b = await browser.newPage({ viewport: { width: 375, height: 812 } });
  a.setDefaultTimeout(16000);
  b.setDefaultTimeout(16000);
  try {
    const code = await member(a, "Asha");
    await member(b, "Dev");
    await b.getByLabel("Squad code").fill(code);
    await b.getByLabel("Send invite").click();
    await a.getByText("Accept", { exact: true }).click();
    await a.getByLabel("Message Dev").click();
    await b.getByLabel("Close panel").click();
    await b.locator(".room").click();
    const arena = async (p: typeof a) =>
      p.getByRole("navigation").getByRole("button", { name: "Arena" }).click();
    await arena(a);
    await a.getByText("Invite to play", { exact: true }).click();
    await b.locator(".arena-invite").first().click();
    await b.getByText("Join game", { exact: true }).click();
    for (const [page, cell] of [
      [a, 1],
      [b, 4],
      [a, 2],
      [b, 5],
      [a, 3],
    ] as const) {
      await page.getByLabel("Cell " + cell, { exact: true }).click();
    }
    await expect(a.getByText("You won", { exact: true })).toBeVisible();
    await expect(b.getByText("Asha won", { exact: true })).toBeVisible();
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBe(
      375,
    );
    await a.getByText("All matches", { exact: true }).click();
    await a.getByLabel("Opponent").selectOption("easy");
    await a.getByText("Ludo", { exact: true }).first().click();
    await a.getByText("Play bot", { exact: true }).click();
    await a.getByRole("button", { name: /Roll die/ }).click();
    await expect(a.getByRole("button", { name: /Roll die ·/ })).toBeVisible();
    await a.getByText("All matches", { exact: true }).click();
    await a.getByText("Chess", { exact: true }).first().click();
    await a.getByLabel("Opponent").selectOption("easy");
    await a.getByText("Play bot", { exact: true }).click();
    await a.getByLabel("e2", { exact: true }).click();
    await a.getByLabel("e4", { exact: true }).click();
    await expect(a.getByLabel("e4", { exact: true })).toContainText("♟");
    await a.getByText("All matches", { exact: true }).click();
    await a.getByText("Prism Relay", { exact: true }).first().click();
    await a.getByLabel("Opponent").selectOption("easy");
    await a.getByText("Play bot", { exact: true }).click();
    await expect(a.locator(".hand button")).toHaveCount(5);
    await a.getByText("All matches", { exact: true }).click();
    await a.locator('[data-game="four"]').click();
    await a.getByLabel("Opponent").selectOption("easy");
    await a.getByText("Play bot", { exact: true }).click();
    await a.getByRole("button", { name: "Drop 4", exact: true }).click();
    await expect(a.locator('.gravity [data-disc="1"]')).toHaveCount(1);
    await expect(a.locator('.gravity [data-disc="2"]')).toHaveCount(1);
    for (const page of [a, b])
      await page
        .getByRole("navigation")
        .getByRole("button", { name: "Comms" })
        .click();
    const field = a.getByRole("textbox", { name: "Message", exact: true });
    await field.fill("Meet at six?");
    await expect(b.getByText("Asha typing…")).toBeVisible();
    await field.press("Enter");
    await expect(
      b.getByRole("log").getByText("Meet at six?", { exact: true }),
    ).toBeVisible();
    await expect(a.getByLabel("Read", { exact: true }).last()).toBeVisible();
    await field.fill("@AI hello");
    await field.press("Enter");
    const assistant = a.getByRole("dialog");
    await assistant
      .getByRole("button", { name: "Search", exact: true })
      .click();
    await assistant.getByLabel("Copilot input").fill("six");
    await assistant.getByRole("checkbox").check();
    await assistant.getByText("Run Search", { exact: true }).click();
    await expect(assistant.locator("summary").first()).toContainText("Asha");
    await assistant.getByLabel("Close Copilot").click();
    await field.fill("");
    await b.getByLabel("Message actions").last().click();
    await b.getByText("🔥", { exact: true }).click();
    await expect(a.getByText("🔥 1")).toBeVisible();
    await b.getByLabel("Message actions").last().click();
    await b.getByLabel("Reply", { exact: true }).click();
    await b
      .getByRole("textbox", { name: "Message", exact: true })
      .fill("See you there");
    await b.getByLabel("Send message").click();
    await expect(a.locator("blockquote")).toHaveText("Meet at six?");
    await a
      .locator(".own")
      .filter({ hasText: /Meet at/ })
      .getByLabel("Message actions")
      .click();
    await a.getByLabel("Edit message").click();
    await field.fill("Meet at seven?");
    await a.getByLabel("Save edit").click();
    await expect(b.locator("blockquote")).toHaveText("Meet at seven?");
    await a.locator("input[type=file]").setInputFiles({
      name: "plan.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Bring snacks"),
    });
    await b.getByRole("button", { name: /plan.txt/ }).click();
    await expect(b.getByRole("link", { name: /plan.txt/ })).toBeVisible();
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBe(
      375,
    );
    a.once("dialog", (dialog) => dialog.accept());
    await a
      .locator(".own")
      .filter({ hasText: /Meet at/ })
      .getByLabel("Message actions")
      .click();
    await a.getByLabel("Delete message").click();
    await expect(
      b.locator(".body").filter({ hasText: "Message removed" }),
    ).toBeVisible();
    await a.getByLabel("Open Squad").click();
    await a.getByLabel("Group name").fill("Orbit crew");
    await a.getByRole("checkbox", { name: "Dev" }).check();
    await a.getByText("Create group").click();
    await expect(a.locator(".threadhead h3")).toHaveText("Orbit crew");
    await b.getByLabel("Back to conversations").click();
    await b.locator(".room").filter({ hasText: "Orbit crew" }).click();
    await field.fill("Group hello");
    await field.press("Enter");
    await expect(
      b.getByRole("log").getByText("Group hello", { exact: true }),
    ).toBeVisible();
    await a.context().setOffline(true);
    await expect(a.getByText("Reconnecting…", { exact: true })).toBeVisible();
    await field.fill("Queued note");
    await field.press("Enter");
    await expect(a.getByText(/Queued offline/)).toBeVisible();
    await a.context().setOffline(false);
    await expect(
      b.locator(".body").filter({ hasText: "Queued note" }),
    ).toHaveCount(1);
    await a.getByLabel("Record voice note").click();
    await expect(a.locator(".wave i").nth(5)).toBeAttached();
    await a.getByText("Send voice note").click();
    await b.getByRole("button", { name: /Voice note/ }).click();
    await expect(b.locator("audio")).toBeAttached();
    await a.getByLabel("Group members").click();
    await a.getByText("Remove", { exact: true }).click();
    await expect(b.locator(".thread")).toHaveCount(0);
    for (const page of [a, b]) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: "Worlds" })
        .click();
      await page
        .getByLabel("World conversation")
        .selectOption({ label: page === a ? "Dev" : "Asha" });
    }
    await expect(b.locator(".walker")).toHaveCount(2);
    await a.getByRole("button", { name: "Rooftop" }).click();
    await expect(b.locator(".sector")).toHaveAttribute("data-scene", "Rooftop");
    await b.getByRole("button", { name: "Capsules" }).click();
    await expect(b.getByLabel("Capsule message")).toBeVisible();
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBe(
      375,
    );
    for (const page of [a, b])
      await page
        .getByRole("button", { name: "Workbench", exact: true })
        .click();
    await a.getByText("My tasks & squad calls", { exact: true }).click();
    await a.getByLabel("Plan title").fill("Prepare slides");
    await a.getByRole("button", { name: "Save task", exact: true }).click();
    await expect(a.getByText("Prepare slides", { exact: true })).toBeVisible();
    await a.getByLabel("Sticky note").fill("Design review");
    await a.getByRole("button", { name: "Add note" }).click();
    await expect(b.locator(".sticky")).toHaveText("Design review");
    await a.getByText("Recap video", { exact: true }).click();
    await a.getByLabel("Recap highlights").fill("First highlight");
    a.once("dialog", (d) => void d.accept());
    await a.getByRole("button", { name: "Export recap" }).click();
    await expect(a.getByText("Download video", { exact: true })).toBeVisible();
    const key = "17".repeat(32);
    for (const page of [a, b]) {
      await page.getByText("Private text room", { exact: true }).click();
      await page.getByLabel("Room key").fill(key);
      await page.getByRole("button", { name: "Unlock room" }).click();
    }
    await a.getByLabel("Private message").fill("Private hello");
    await a.getByRole("button", { name: "Send encrypted" }).click();
    await expect(b.getByText("Private hello", { exact: true })).toBeVisible();
    await b.getByRole("button", { name: "Lock", exact: true }).click();
    await expect(b.getByText("Private hello", { exact: true })).toHaveCount(0);
  } finally {
    await a.close();
    await b.close();
  }
});
