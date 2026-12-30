import { test, expect } from "../../src/test";
import type { Locator } from "../../src/test";

// A Locator whose found() and text() change after a given number of reads.
function changingLocator(name: string, before: string | undefined, after: string | undefined, readsBefore: number): Locator & { reads: number } {
  const locator = {
    reads: 0,
    describe: () => name,
    current(): string | undefined {
      return locator.reads++ < readsBefore ? before : after;
    },
    async found() {
      return locator.current() !== undefined;
    },
    async text() {
      return locator.current() ?? "";
    },
  };
  return locator;
}

function fixedLocator(name: string, value: string | undefined): Locator {
  return changingLocator(name, value, value, 0);
}

test.describe("toBeVisible", () => {
  test("waits until the locator is found", async () => {
    const locator = changingLocator("fake", undefined, "here", 3);
    await expect(locator).toBeVisible();
    expect(locator.reads).toBe(4);
  });

  test(".not waits until the locator is gone", async () => {
    const locator = changingLocator("fake", "here", undefined, 2);
    await expect(locator).not.toBeVisible();
    expect(locator.reads).toBe(3);
  });

  test("fails after the timeout with the name and the last value", async () => {
    const started = Date.now();
    const error = await expect(fixedLocator("fake api", undefined))
      .toBeVisible({ timeout: 300 })
      .catch((e: Error) => e);
    expect(Date.now() - started).toBeGreaterThanOrEqual(300);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Locator: fake api");
    expect((error as Error).message).toContain("Received: not found");
    expect((error as Error).message).toContain("Timeout: 300ms");
  });

  test(".not fails when the locator stays found", async () => {
    const error = await expect(fixedLocator("fake api", "here"))
      .not.toBeVisible({ timeout: 200 })
      .catch((e: Error) => e);
    expect((error as Error).message).toContain(".not.toBeVisible");
    expect((error as Error).message).toContain("Expected: not visible");
    expect((error as Error).message).toContain("Received: visible");
  });

  test("treats an error thrown while reading as not found", async () => {
    const broken: Locator = {
      describe: () => "broken",
      found: async () => {
        throw new Error("no daemon");
      },
      text: async () => "",
    };
    await expect(broken).not.toBeVisible();
    const error = await expect(broken).toBeVisible({ timeout: 100 }).catch((e: Error) => e);
    expect((error as Error).message).toContain("Received: error: no daemon");
  });
});

test.describe("toHaveText", () => {
  test("waits until the whole text matches, ignoring surrounding white space", async () => {
    await expect(changingLocator("fake", "starting", "  ready\n", 2)).toHaveText("ready");
  });

  test("takes a regular expression", async () => {
    await expect(fixedLocator("fake", "version 1.2.3")).toHaveText(/version \d+\.\d+/);
  });

  test("does not match part of the text", async () => {
    await expect(fixedLocator("fake", "ready now")).not.toHaveText("ready");
  });

  test("takes ignoreCase", async () => {
    await expect(fixedLocator("fake", "READY")).toHaveText("ready", { ignoreCase: true });
  });

  test("fails after the timeout with the name and the last text", async () => {
    const error = await expect(fixedLocator("fake api", "starting"))
      .toHaveText("ready", { timeout: 200 })
      .catch((e: Error) => e);
    expect((error as Error).message).toContain("Locator: fake api");
    expect((error as Error).message).toContain('Expected: text "ready"');
    expect((error as Error).message).toContain('Received: "starting"');
  });
});

test.describe("toContainText", () => {
  test("waits until the text contains the substring", async () => {
    await expect(changingLocator("fake", "booting", "booting\nlistening on 8080\n", 2)).toContainText(
      "listening on 8080",
    );
  });

  test(".not passes when the substring is missing", async () => {
    await expect(fixedLocator("fake", "booting")).not.toContainText("error");
  });

  test("fails after the timeout with the name and the last text", async () => {
    const error = await expect(fixedLocator("fake logs", "booting"))
      .toContainText("listening", { timeout: 200 })
      .catch((e: Error) => e);
    expect((error as Error).message).toContain("Locator: fake logs");
    expect((error as Error).message).toContain('Expected: text containing "listening"');
    expect((error as Error).message).toContain('Received: "booting"');
  });
});

test.describe("expect.timeout", () => {
  test("is the default timeout, as configured with expect.configure", async () => {
    const shortExpect = expect.configure({ timeout: 150 });
    const started = Date.now();
    const error = await shortExpect(fixedLocator("fake", undefined))
      .toBeVisible()
      .catch((e: Error) => e);
    expect(Date.now() - started).toBeLessThan(2000);
    expect((error as Error).message).toContain("Timeout: 150ms");
  });

  // playwright.config.ts leaves expect.timeout unset, so it is Playwright's 5000ms.
  test("defaults to Playwright's expect timeout", async () => {
    const error = await expect(fixedLocator("fake", undefined))
      .toBeVisible()
      .catch((e: Error) => e);
    expect((error as Error).message).toContain("Timeout: 5000ms");
  });
});

test.describe("Playwright's page and locator", () => {
  test("still use Playwright's matchers", async ({ page }) => {
    await page.setContent("<p>ようこそ</p><p hidden>secret</p>");
    await expect(page.getByText("ようこそ")).toBeVisible();
    await expect(page.getByText("secret")).not.toBeVisible();
    await expect(page.locator("p").first()).toHaveText("ようこそ");
    await expect(page.locator("body")).toContainText("ようこそ");
    await expect(page).toHaveTitle("");
  });

  test("still fail with Playwright's message", async ({ page }) => {
    await page.setContent("<p>ようこそ</p>");
    const error = await expect(page.getByText("さようなら"))
      .toBeVisible({ timeout: 200 })
      .catch((e: Error) => e);
    expect((error as Error).message).toContain("getByText('さようなら')");
  });
});
