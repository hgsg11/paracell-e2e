import { test, expect } from "../../src/test";

test("a command that exits with 0 is found", async ({ cli }) => {
  await expect(cli.locator("true")).toBeVisible();
});

test("a command that exits with another code is not found", async ({ cli }) => {
  await expect(cli.locator("exit 3")).not.toBeVisible();
});

test("the text is the standard output", async ({ cli }) => {
  await expect(cli.locator("echo hello; echo noise >&2")).toHaveText("hello");
  await expect(cli.locator("printf 'a\\nlistening on 8080\\n'")).toContainText("listening on 8080");
});

test("the command runs again on every read until it passes", async ({ cli }, testInfo) => {
  const counter = testInfo.outputPath("count");
  const command = `n=$(cat '${counter}' 2>/dev/null || echo 0); n=$((n+1)); echo $n > '${counter}'; [ $n -ge 3 ]`;
  await expect(cli.locator(command)).toBeVisible();
});

test("a failure names the command and shows its last output", async ({ cli }) => {
  const error = await expect(cli.locator("echo starting"))
    .toHaveText("ready", { timeout: 200 })
    .catch((e: Error) => e);
  expect((error as Error).message).toContain('Locator: cli "echo starting"');
  expect((error as Error).message).toContain('Received: "starting\\n"');
});
