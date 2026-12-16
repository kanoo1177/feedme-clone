import { expect, test } from "@playwright/test";

test("첫 화면은 제목, 부제, 입력란만 보여 준다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("FEED-ME");
  await expect(page.getByRole("heading", { level: 1, name: "FEED-ME" })).toBeVisible();
  await expect(page.getByText("어떤 URL이든, Markdown으로.")).toBeVisible();
  await expect(page.getByLabel("웹 페이지 URL")).toBeVisible();
  await expect(page.getByRole("button", { name: "변환" })).toBeDisabled();
});

test("로컬호스트 주소는 경고로 막는다", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("웹 페이지 URL").fill("localhost:3000");
  await page.keyboard.press("Enter");

  const alert = page.getByRole("alert").filter({ hasText: "이 주소는 가져올 수 없습니다" });
  await expect(alert).toBeVisible();
  await page.getByRole("button", { name: "지우기" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByLabel("웹 페이지 URL")).toBeFocused();
});

test("다크모드 선택은 새로고침 후에도 유지된다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "다크모드로 전환" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "라이트모드로 전환" })).toBeVisible();
});
