// An example adapter that reads Docker through its CLI.
//   locator("<container>")      found: the container is running; text: its state
//   locator("<container>/logs") found: the container exists;     text: its logs

import { run } from "./cli";
import type { Locator, Page } from "../port";

export type DockerOptions = {
  command?: string; // the docker binary, "docker" by default
};

const logsSuffix = "/logs";

export class DockerPage implements Page {
  constructor(private readonly options: DockerOptions = {}) {}

  locator(query: string): Locator {
    const command = this.options.command ?? "docker";
    if (query.endsWith(logsSuffix)) {
      return new DockerLogsLocator(command, query.slice(0, -logsSuffix.length));
    }
    return new DockerContainerLocator(command, query);
  }
}

class DockerContainerLocator implements Locator {
  constructor(
    private readonly command: string,
    private readonly container: string,
  ) {}

  describe(): string {
    return `docker ${JSON.stringify(this.container)}`;
  }

  async found(): Promise<boolean> {
    return (await this.state()) === "running";
  }

  async text(): Promise<string> {
    return (await this.state()) ?? "";
  }

  // The container's state ("running", "exited", ...), or undefined when there
  // is no such container.
  private async state(): Promise<string | undefined> {
    const result = await run(this.command, ["inspect", "--format", "{{.State.Status}}", this.container]);
    return result.code === 0 ? result.stdout.trim() : undefined;
  }
}

class DockerLogsLocator implements Locator {
  constructor(
    private readonly command: string,
    private readonly container: string,
  ) {}

  describe(): string {
    return `docker ${JSON.stringify(this.container + logsSuffix)}`;
  }

  async found(): Promise<boolean> {
    return (await this.logs()) !== undefined;
  }

  async text(): Promise<string> {
    return (await this.logs()) ?? "";
  }

  // The container's standard output and standard error, or undefined when
  // there is no such container.
  private async logs(): Promise<string | undefined> {
    const result = await run(this.command, ["logs", this.container]);
    return result.code === 0 ? result.stdout + result.stderr : undefined;
  }
}
