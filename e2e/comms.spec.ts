import { test, expect, type Page } from "@playwright/test";
async function member(page: Page, name: string) {
  await page.goto("/");
  await page
    .getByLabel("Phone number")
    .fill("+1555" + Math.floor(1000000 + Math.random() * 9000000));
  await page.getByRole("button", { name: "Get test code" }).click();
  await page
    .getByLabel("Verification code")
    .fill((await page.locator("output").innerText()).slice(-6));
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByText("Signed in", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Comms" })
    .click();
  await page.getByLabel("Open Squad").click();
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  return page.locator(".code b").innerText();
}
test("two separate accounts exchange messages, reactions, files and group invitations", async ({
  browser,
}) => {
  test.setTimeout(100000);
  const a = await browser.newPage({ viewport: { width: 1380, height: 840 } });
  const b = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    const code = await member(a, "Asha");
    await member(b, "Dev");
    await b.getByLabel("Squad code").fill(code);
    await b.getByLabel("Send invite").click();
    await a.getByText("Accept", { exact: true }).click();
    await a.getByLabel("Message Dev").click();
    await b.getByLabel("Close panel").click();
    await b.locator(".room").click();
    const field = a.getByRole("textbox", { name: "Message", exact: true });
    await field.fill("Meet at six?");
    await expect(b.getByText("Asha typing…")).toBeVisible();
    await field.press("Enter");
    await expect(
      b.getByRole("log").getByText("Meet at six?", { exact: true }),
    ).toBeVisible();
    await expect(a.getByLabel("Read", { exact: true })).toBeVisible();
    await b.getByLabel("Message actions").click();
    await b.getByText("🔥", { exact: true }).click();
    await expect(a.getByText("🔥 1")).toBeVisible();
    await b.getByLabel("Message actions").click();
    await b.getByLabel("Reply", { exact: true }).click();
    await b
      .getByRole("textbox", { name: "Message", exact: true })
      .fill("See you there");
    await b.getByLabel("Send message").click();
    await expect(a.locator("blockquote")).toHaveText("Meet at six?");
    await a.getByLabel("Message actions").first().click();
    await a.getByLabel("Edit message").click();
    await field.fill("Meet at seven?");
    await a.getByLabel("Save edit").click();
    await expect(b.locator("blockquote")).toHaveText("Meet at seven?");
    await a
      .locator("input[type=file]")
      .setInputFiles({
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
    await a.getByLabel("Message actions").first().click();
    await a.getByLabel("Delete message").click();
    await expect(b.locator(".body").first()).toHaveText("Message removed");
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
  } finally {
    await a.close();
    await b.close();
  }
});
