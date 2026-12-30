import { defineConfig } from "@playwright/test";

// Tests live in tests/<ticket-id>/<test-case>.ts. Evidence that a test keeps
// on purpose (screenshots and the like) goes to tests/<ticket-id>/evidence/;
// Playwright's own run output stays in test-results/ and is not committed.
export default defineConfig({
  testDir: "tests",
  testMatch: "*/*.ts",
  outputDir: "test-results",
  reporter: [["list"], ["html", { open: "never" }]],
});
