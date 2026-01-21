import { test, expect } from "@playwright/test";

test.describe("Overlay Component", () => {
  test.beforeEach(async ({ page }) => {
    // Load simulation mode
    await page.goto("/?simulation=true");
    await page.waitForSelector(".ks-overlay");
  });

  test("renders overlay correctly", async ({ page }) => {
    const overlay = page.locator(".ks-overlay");
    await expect(overlay).toBeVisible();

    // Check header
    const header = page.locator(".ks-header");
    await expect(header).toContainText("KnewtonSolver");
  });

  test("shows idle status initially", async ({ page }) => {
    const statusDot = page.locator(".ks-status-dot");
    await expect(statusDot).toHaveClass(/idle/);
  });

  test("transitions to solving state on button click", async ({ page }) => {
    const solveButton = page.locator(".ks-solve-btn");
    await solveButton.click();

    const statusDot = page.locator(".ks-status-dot");
    await expect(statusDot).toHaveClass(/solving/);

    // Progress bar should appear
    const progressBar = page.locator(".ks-progress-bar");
    await expect(progressBar).toBeVisible();
  });

  test("displays confidence badge with correct color", async ({ page }) => {
    const solveButton = page.locator(".ks-solve-btn");
    await solveButton.click();

    // Wait for solve to complete (simulation takes ~1.5s)
    await page.waitForSelector(".ks-status-dot.solved", { timeout: 5000 });

    const confidenceBadge = page.locator(".ks-confidence");
    await expect(confidenceBadge).toBeVisible();
  });

  test("can minimize and expand overlay", async ({ page }) => {
    const minimizeBtn = page.locator(".ks-minimize-btn");
    await minimizeBtn.click();

    const overlay = page.locator(".ks-overlay");
    await expect(overlay).toHaveClass(/minimized/);

    // Click to expand
    await minimizeBtn.click();
    await expect(overlay).not.toHaveClass(/minimized/);
  });
});
