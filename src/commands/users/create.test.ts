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

function stubFetch(body: Record<string, unknown>, status = 201) {
  process.env.DX_API_BASE_URL = "https://api.example.com";
  getToken.mockReturnValue("token-123");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })),
  );
}

async function runCreate(...args: string[]) {
  const { run } = await import("../../cli.js");
  await run(["node", "dx", "users", "create", "ada@example.com", ...args]);
}

function expectRequestBody(body: Record<string, unknown>) {
  expect(fetch).toHaveBeenCalledWith(
    "https://api.example.com/users.create",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ email: "ada@example.com", ...body }),
    }),
  );
}

describe("users create", () => {
  it("adds a user and shows the properties the API returned", async () => {
    stubFetch({
      ok: true,
      status: "created",
      user: {
        email: "ada@example.com",
        start_date: "2024-10-07",
        exclude_from_snapshots: false,
        github_username: "ada-lovelace",
        additional_emails: [],
      },
    });

    await runCreate(
      "--name",
      "Ada Lovelace",
      "--start-date",
      "2024-10-07",
      "--github-username",
      "ada-lovelace",
    );

    expectRequestBody({
      name: "Ada Lovelace",
      start_date: "2024-10-07",
      github_username: "ada-lovelace",
    });
    const out = stdoutWrites.join("");
    expect(out).toContain("Added user");
    expect(out).toContain("ada@example.com");
    expect(out).toContain("Start date");
    expect(out).toContain("ada-lovelace");
    expect(out).not.toContain("GitLab username");
  });

  it("sends every property the API accepts in one request", async () => {
    stubFetch({
      ok: true,
      status: "created",
      user: { email: "ada@example.com" },
    });

    await runCreate(
      "--name",
      "Ada Lovelace",
      "--start-date",
      "2024-10-07",
      "--timezone",
      "America/Chicago",
      "--github-username",
      "ada-lovelace",
      "--additional-github-username",
      "ada-work",
      "--gitlab-username",
      "ada.lovelace",
      "--ai-light-adoption-date",
      "2024-01-01",
      "--ai-moderate-adoption-date",
      "2024-02-01",
      "--ai-heavy-adoption-date",
      "2024-03-01",
      "--sso-email",
      "ada@sso.example.com",
      "--protected",
      "true",
      "--exclude-from-snapshots",
      "false",
      "--developer",
      "TRUE",
      "--microsoft-object-id",
      "8f2c2b0a-7504-4e82-b313-e4e9980cd3ae",
      "--microsoft-upn",
      "ada@corp.example.com",
    );

    expectRequestBody({
      name: "Ada Lovelace",
      start_date: "2024-10-07",
      timezone: "America/Chicago",
      github_username: "ada-lovelace",
      additional_github_username: "ada-work",
      gitlab_username: "ada.lovelace",
      ai_light_adoption_date: "2024-01-01",
      ai_moderate_adoption_date: "2024-02-01",
      ai_heavy_adoption_date: "2024-03-01",
      sso_email: "ada@sso.example.com",
      protected: true,
      exclude_from_snapshots: false,
      developer: true,
      microsoft_object_id: "8f2c2b0a-7504-4e82-b313-e4e9980cd3ae",
      microsoft_upn: "ada@corp.example.com",
    });
  });

  it("sends only the email when no options are passed", async () => {
    stubFetch({
      ok: true,
      status: "created",
      user: { email: "ada@example.com" },
    });

    await runCreate();

    expectRequestBody({});
    expect(stdoutWrites.join("")).toContain("Added user");
  });

  it("sends each --attribute as a name and value, keeping text after the first =", async () => {
    stubFetch({
      ok: true,
      status: "created",
      user: { email: "ada@example.com" },
    });

    await runCreate(
      "--attribute",
      "Department=Engineering",
      "--attribute",
      " Cost center =R&D=42",
    );

    expectRequestBody({
      attributes: [
        { name: "Department", value: "Engineering" },
        { name: "Cost center", value: "R&D=42" },
      ],
    });
  });

  it("says the user is waiting on Teams when the API returns pending", async () => {
    stubFetch({ ok: true, status: "pending" }, 202);

    await runCreate("--microsoft-upn", "ada@corp.example.com");

    const out = stdoutWrites.join("");
    expect(out).toContain("Installed the DX app in Microsoft Teams");
    expect(out).toContain("once Teams confirms the install");
    expect(out).not.toContain("Added user");
  });

  it("prints the API response with --json", async () => {
    const response = { ok: true, status: "pending" };
    stubFetch(response, 202);

    const { run } = await import("../../cli.js");
    await run(["node", "dx", "--json", "users", "create", "ada@example.com"]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(response);
  });

  describe("argument validation", () => {
    async function expectArgumentError(args: string[], message: string) {
      stubFetch({ ok: true });
      const exitSpy = vi
        .spyOn(process, "exit")
        .mockImplementation(() => undefined as never);

      await runCreate(...args);

      expect(stderrWrites.join("")).toContain(message);
      expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
      expect(fetch).not.toHaveBeenCalled();
    }

    it.each(["--protected", "--exclude-from-snapshots", "--developer"])(
      "rejects a %s value that is not true or false",
      async (flag) => {
        await expectArgumentError(
          [flag, "null"],
          `${flag} must be true or false`,
        );
      },
    );

    it.each(["next week", "2024-2-3", "2024-02-30", "null"])(
      "rejects the date %s",
      async (date) => {
        await expectArgumentError(
          ["--start-date", date],
          "--start-date must be a date formatted as YYYY-MM-DD",
        );
      },
    );

    it.each(["Department", "=Engineering"])(
      "rejects the attribute %s",
      async (attribute) => {
        await expectArgumentError(
          ["--attribute", attribute],
          `Invalid --attribute format: "${attribute}". Expected name=value.`,
        );
      },
    );
  });

  describe("error messages", () => {
    it("points to users update for someone already in DX", async () => {
      stubFetch({ ok: false, error: "User already exists" }, 409);
      vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

      await runCreate("--name", "Ada Lovelace");

      expect(stderrWrites.join("")).toContain("dx users update");
    });

    it("shows the API message for other refusals", async () => {
      stubFetch(
        {
          ok: false,
          error: "Name is managed by this account's messaging integration",
        },
        422,
      );
      vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

      await runCreate("--name", "Ada Lovelace");

      expect(stderrWrites.join("")).toContain(
        "Name is managed by this account's messaging integration",
      );
    });

    it("shows the API's message when the error is a code", async () => {
      stubFetch(
        {
          ok: false,
          error: "query_timeout",
          message:
            "This account's users are being changed by a users import or other requests. Try again shortly.",
        },
        503,
      );
      vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

      await runCreate("--name", "Ada Lovelace");

      expect(stderrWrites.join("")).toContain(
        "This account's users are being changed by a users import or other requests. Try again shortly.",
      );
      expect(stderrWrites.join("")).not.toContain("query_timeout");
    });

    it("keeps the API error unchanged with --json", async () => {
      stubFetch({ ok: false, error: "User already exists" }, 409);
      vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

      const { run } = await import("../../cli.js");
      await run(["node", "dx", "--json", "users", "create", "ada@example.com"]);

      expect(JSON.parse(stdoutWrites.join(""))).toEqual({
        ok: false,
        error: "User already exists",
        http_status: 409,
        body: { ok: false, error: "User already exists" },
      });
    });
  });
});
