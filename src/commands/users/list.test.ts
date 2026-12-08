import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EXIT_CODES } from "../../errors.js";

const setToken = vi.fn();
const deleteToken = vi.fn();
const getToken = vi.fn();

vi.mock("../../secrets.js", () => ({
  setToken,
  deleteToken,
  getToken,
}));

const originalEnv = { ...process.env };
const stdoutWrites: string[] = [];
const stderrWrites: string[] = [];

beforeEach(() => {
  process.env = { ...originalEnv };
  getToken.mockReset();
  setToken.mockReset();
  deleteToken.mockReset();
  vi.restoreAllMocks();
  stdoutWrites.length = 0;
  stderrWrites.length = 0;
  vi.spyOn(process.stdout, "write").mockImplementation(((
    chunk: string | Uint8Array,
  ) => {
    stdoutWrites.push(String(chunk));
    return true;
  }) as typeof process.stdout.write);
  vi.spyOn(process.stderr, "write").mockImplementation(((
    chunk: string | Uint8Array,
  ) => {
    stderrWrites.push(String(chunk));
    return true;
  }) as typeof process.stderr.write);
});

afterEach(() => {
  process.env = { ...originalEnv };
  vi.unstubAllGlobals();
});

describe("users list", () => {
  const listResponse = {
    ok: true as const,
    users: [
      {
        id: "NTEyMDUw",
        name: "Jane Smith",
        email: "jane@example.com",
        sso_email: null,
        additional_emails: ["jane.smith@example.org"],
        github_username: "jane-smith",
        gitlab_username: null,
        additional_github_username: null,
        attributes: [{ name: "Level", value: "Senior Engineer" }],
        created_at: "2026-03-04T05:06:07.000Z",
        deleted_at: null,
        exclude_from_snapshots: false,
        developer: null,
        roles: [{ name: "Admin", description: "Full access" }],
      },
    ],
    next_page: 2,
    total: 125,
    total_pages: 2,
  };

  function stubFetch(
    body: Record<string, unknown> = listResponse,
    status = 200,
  ) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })),
    );
  }

  it("lists users in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    stubFetch();

    const { run } = await import("../../cli.js");
    await run(["node", "dx", "users", "list"]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/users.list",
      expect.objectContaining({ method: "GET" }),
    );
    const out = stdoutWrites.join("");
    expect(out).toContain("Jane Smith");
    expect(out).toContain("NTEyMDUw");
    expect(out).toContain("jane@example.com");
    expect(out).toContain("jane.smith@example.org");
    expect(out).toContain("- Level: Senior Engineer");
    expect(out).toContain("- Admin");
    expect(out).toContain("of 125 users");
    expect(out).toContain("Next page: 2");
    expect(out).not.toContain("Deleted");
  });

  it("shows a user without an email and a deleted user's timestamps", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    stubFetch({
      ...listResponse,
      users: [
        {
          ...listResponse.users[0],
          email: null,
          deleted_at: "2026-05-06T07:08:09.000Z",
        },
      ],
    });

    const { run } = await import("../../cli.js");
    await run(["node", "dx", "users", "list"]);

    const out = stdoutWrites.join("");
    expect(out).toMatch(/Email:\s+\(None\)/);
    expect(out).toMatch(/Created:\s+.+ ago \(2026-03-04T05:06:07.000Z\)/);
    expect(out).toMatch(/Deleted:\s+.+ ago \(2026-05-06T07:08:09.000Z\)/);
  });

  it("sends all_users=true with --all-users", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    stubFetch();

    const { run } = await import("../../cli.js");
    await run(["node", "dx", "--json", "users", "list", "--all-users"]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/users.list?all_users=true",
      expect.objectContaining({ method: "GET" }),
    );
    expect(JSON.parse(stdoutWrites.join(""))).toEqual(listResponse);
  });

  it("sends the page options", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    stubFetch();

    const { run } = await import("../../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "users",
      "list",
      "--page",
      "2",
      "--page-size",
      "10",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/users.list?page=2&page_size=10",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("rejects a page that is not a positive integer", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    stubFetch();
    const exit = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../../cli.js");
    await run(["node", "dx", "users", "list", "--page", "0"]);

    expect(exit).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
    expect(fetch).not.toHaveBeenCalled();
  });
});
