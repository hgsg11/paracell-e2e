// The e2e port: the shape that every target a test checks has to take.
// The names follow Playwright, so a test reads the same whether it checks a
// browser page or a Docker container or a command.

// Like Playwright's Page: chooses what to check with a locator.
export interface Page {
  locator(query: string): Locator;
}

// Like Playwright's Locator: the matchers in src/expect.ts call only this.
export interface Locator {
  describe(): string; // the name a failure message shows
  found(): Promise<boolean>; // whether it is there (used by toBeVisible)
  text(): Promise<string>; // its content (used by toHaveText and toContainText)
}

// Tells a port Locator from anything else, such as a Playwright Locator,
// which has neither found() nor text().
export function isLocator(value: unknown): value is Locator {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.describe === "function" &&
    typeof candidate.found === "function" &&
    typeof candidate.text === "function"
  );
}
