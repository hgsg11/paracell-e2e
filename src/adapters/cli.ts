// An example adapter: locator("<command>") runs the command in a shell each
// time it is read. Exit code 0 means it is found; its standard output is its
// text.

import { spawn } from "node:child_process";
import type { Locator, Page } from "../port";

export type CliOptions = {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  shell?: string;
};

export type CommandResult = {
  code: number | null;
  stdout: string;
  stderr: string;
};

export function run(
  file: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd: options.cwd, env: options.env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

export class CliPage implements Page {
  constructor(private readonly options: CliOptions = {}) {}

  locator(command: string): Locator {
    return new CliLocator(command, this.options);
  }
}

class CliLocator implements Locator {
  constructor(
    private readonly command: string,
    private readonly options: CliOptions,
  ) {}

  describe(): string {
    return `cli ${JSON.stringify(this.command)}`;
  }

  async found(): Promise<boolean> {
    return (await this.execute()).code === 0;
  }

  async text(): Promise<string> {
    return (await this.execute()).stdout;
  }

  private execute(): Promise<CommandResult> {
    const shell = this.options.shell ?? "sh";
    return run(shell, ["-c", this.command], { cwd: this.options.cwd, env: this.options.env });
  }
}
