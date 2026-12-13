import { expect, type Page } from "@playwright/test";
export async function member(page: Page, name: string) {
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
