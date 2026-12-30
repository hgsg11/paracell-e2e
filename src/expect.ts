// Playwright's own toBeVisible, toHaveText and toContainText, extended so that
// they also take a port Locator (src/port.ts). A Playwright Locator still goes
// to Playwright's matcher; a port Locator is read again and again until it
// meets the condition or the timeout passes, as Playwright's matchers do.

import { expect as baseExpect } from "@playwright/test";
import type { ExpectMatcherState, MatcherReturnType } from "@playwright/test";
import { isLocator } from "./port";
import type { Locator } from "./port";

export type TimeoutOptions = { timeout?: number };
export type TextOptions = TimeoutOptions & { ignoreCase?: boolean };
export type ExpectedText = string | RegExp;

// The same back-off Playwright uses between reads.
const pollIntervals = [100, 250, 500, 1000];

type Reading<T> = { value: T } | { error: Error };

type Condition<T> = {
  read: (locator: Locator) => Promise<T>;
  matches: (value: T) => boolean;
};

type Report = {
  expected: string;
  received: string;
};

async function poll<T>(
  locator: Locator,
  condition: Condition<T>,
  isNot: boolean,
  timeout: number,
): Promise<{ pass: boolean; last: Reading<T> }> {
  const deadline = timeout === 0 ? Infinity : Date.now() + timeout;
  for (let attempt = 0; ; attempt++) {
    const last = await readOnce(locator, condition.read);
    const pass = "value" in last && condition.matches(last.value);
    if (pass !== isNot) return { pass, last };
    const wait = pollIntervals[Math.min(attempt, pollIntervals.length - 1)];
    const remaining = deadline - Date.now();
    if (remaining <= 0) return { pass, last };
    await sleep(Math.min(wait, remaining));
  }
}

async function readOnce<T>(
  locator: Locator,
  read: (locator: Locator) => Promise<T>,
): Promise<Reading<T>> {
  try {
    return { value: await read(locator) };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function assertLocator<T>(
  state: ExpectMatcherState,
  name: string,
  locator: Locator,
  condition: Condition<T>,
  timeout: number,
  report: (last: Reading<T>) => Report,
): Promise<MatcherReturnType> {
  const { pass, last } = await poll(locator, condition, state.isNot, timeout);
  const { expected, received } = report(last);
  const not = state.isNot ? ".not" : "";
  return {
    name,
    pass,
    expected,
    actual: "value" in last ? last.value : last.error.message,
    timeout,
    message: () =>
      [
        `expect(locator)${not}.${name}() failed`,
        "",
        `Locator: ${locator.describe()}`,
        `Expected: ${state.isNot ? "not " : ""}${expected}`,
        `Received: ${received}`,
        `Timeout: ${timeout}ms`,
      ].join("\n"),
  };
}

// Hands a value that is not a port Locator to Playwright's own matcher.
async function delegate(
  state: ExpectMatcherState,
  name: string,
  received: unknown,
  args: unknown[],
): Promise<MatcherReturnType> {
  const assertion = state.isNot ? baseExpect(received).not : baseExpect(received);
  const matcher = (assertion as unknown as Record<string, (...a: unknown[]) => Promise<void>>)[name];
  try {
    await matcher(...args);
    return { name, pass: !state.isNot, message: () => "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name, pass: state.isNot, message: () => message };
  }
}

function timeoutOf(state: ExpectMatcherState, options?: TimeoutOptions): number {
  return options?.timeout ?? state.timeout;
}

function receivedText(last: Reading<string>): string {
  return "value" in last ? JSON.stringify(last.value) : `error: ${last.error.message}`;
}

function normalizeWhiteSpace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function textCondition(
  expected: ExpectedText,
  options: TextOptions | undefined,
  whole: boolean,
): Condition<string> {
  const ignoreCase = options?.ignoreCase ?? false;
  if (expected instanceof RegExp) {
    const flags = ignoreCase && !expected.flags.includes("i") ? expected.flags + "i" : expected.flags;
    const pattern = new RegExp(expected.source, flags.replace("g", ""));
    return { read: (locator) => locator.text(), matches: (text) => pattern.test(text) };
  }
  const fold = (text: string) => {
    const normalized = normalizeWhiteSpace(text);
    return ignoreCase ? normalized.toLowerCase() : normalized;
  };
  const want = fold(expected);
  return {
    read: (locator) => locator.text(),
    matches: (text) => (whole ? fold(text) === want : fold(text).includes(want)),
  };
}

function printExpected(expected: ExpectedText): string {
  return expected instanceof RegExp ? String(expected) : JSON.stringify(expected);
}

export const expect = baseExpect.extend({
  async toBeVisible(this: ExpectMatcherState, received: unknown, options?: TimeoutOptions) {
    if (!isLocator(received)) return delegate(this, "toBeVisible", received, [options]);
    return assertLocator(
      this,
      "toBeVisible",
      received,
      { read: (locator) => locator.found(), matches: (found) => found },
      timeoutOf(this, options),
      (last) => ({
        expected: "visible",
        received:
          "value" in last ? (last.value ? "visible" : "not found") : `error: ${last.error.message}`,
      }),
    );
  },

  async toHaveText(
    this: ExpectMatcherState,
    received: unknown,
    expected: ExpectedText,
    options?: TextOptions,
  ) {
    if (!isLocator(received)) return delegate(this, "toHaveText", received, [expected, options]);
    return assertLocator(
      this,
      "toHaveText",
      received,
      textCondition(expected, options, true),
      timeoutOf(this, options),
      (last) => ({
        expected: `text ${printExpected(expected)}`,
        received: receivedText(last),
      }),
    );
  },

  async toContainText(
    this: ExpectMatcherState,
    received: unknown,
    expected: ExpectedText,
    options?: TextOptions,
  ) {
    if (!isLocator(received)) return delegate(this, "toContainText", received, [expected, options]);
    return assertLocator(
      this,
      "toContainText",
      received,
      textCondition(expected, options, false),
      timeoutOf(this, options),
      (last) => ({
        expected: `text containing ${printExpected(expected)}`,
        received: receivedText(last),
      }),
    );
  },
});
