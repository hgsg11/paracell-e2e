import { test, expect } from "../../src/test";
import { run } from "../../src/adapters/cli";

// These tests start a throwaway container, so they need a running Docker
// daemon; without one they are skipped.
const container = `paracell-e2e-docker-${process.pid}`;
const image = "busybox";

async function dockerAvailable(): Promise<boolean> {
  try {
    return (await run("docker", ["info", "--format", "{{.ServerVersion}}"])).code === 0;
  } catch {
    return false;
  }
}

test.describe("docker adapter", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.skip(!(await dockerAvailable()), "Docker is not available");
    test.setTimeout(120_000);
    const started = await run("docker", [
      "run",
      "--detach",
      "--name",
      container,
      image,
      "sh",
      "-c",
      "sleep 1; echo listening on 8080; sleep 60",
    ]);
    if (started.code !== 0) throw new Error(`docker run failed: ${started.stderr}`);
  });

  test.afterAll(async () => {
    if (await dockerAvailable()) await run("docker", ["rm", "--force", container]);
  });

  test("a running container is found", async ({ docker }) => {
    await expect(docker.locator(container)).toBeVisible();
    await expect(docker.locator(container)).toHaveText("running");
  });

  test("its logs are its text, read until they contain the line", async ({ docker }) => {
    await expect(docker.locator(`${container}/logs`)).toContainText("listening on 8080");
  });

  test("a missing container is not found", async ({ docker }) => {
    await expect(docker.locator(`${container}-missing`)).not.toBeVisible();
    await expect(docker.locator(`${container}-missing/logs`)).not.toBeVisible();
  });

  test("a stopped container is not found, but its logs are", async ({ docker }) => {
    await run("docker", ["stop", "--time", "0", container]);
    await expect(docker.locator(container)).not.toBeVisible();
    await expect(docker.locator(container)).toHaveText("exited");
    await expect(docker.locator(`${container}/logs`)).toBeVisible();
  });
});
