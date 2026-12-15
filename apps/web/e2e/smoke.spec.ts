import { expect, test } from "./fixtures";

test("the placeholder page loads and passes axe at both widths in both schemes", async ({
  page,
  expectAccessible,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "BlogRSS" })).toBeVisible();
  await expectAccessible(page);
});
