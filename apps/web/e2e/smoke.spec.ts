import { expect, test } from "./fixtures";

test("the login page loads and passes axe at both widths in both schemes", async ({
  page,
  expectAccessible,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Log in to Rill" })).toBeVisible();
  await expectAccessible(page);
});
