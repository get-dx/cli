import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWelcomeAnimation } from "./welcomeAnimation.js";

describe("renderWelcomeAnimation", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("preserves terminal scrollback", async () => {
    vi.useFakeTimers();
    vi.stubEnv("DX_DISABLE_WELCOME_ANIMATION", "");
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      writes.push(String(chunk));
      return true;
    });

    const done = renderWelcomeAnimation();
    await vi.runAllTimersAsync();
    await done;

    const output = writes.join("");
    expect(output).toContain("\x1b[2J");
    expect(output).not.toContain("\x1b[3J");
  });
});
