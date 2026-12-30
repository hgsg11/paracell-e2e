// What a test imports instead of @playwright/test. The adapters come in as
// fixtures, next to Playwright's own page.

import { test as base } from "@playwright/test";
import { CliPage } from "./adapters/cli";
import { DockerPage } from "./adapters/docker";
import type { Page } from "./port";

export { expect } from "./expect";
export type { Locator, Page } from "./port";

export type Adapters = {
  docker: Page;
  cli: Page;
};

export const test = base.extend<Adapters>({
  docker: async ({}, use) => {
    await use(new DockerPage());
  },
  cli: async ({}, use) => {
    await use(new CliPage());
  },
});
