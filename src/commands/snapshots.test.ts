import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EXIT_CODES } from "../errors.js";
import type {
  SnapshotAllocationPercentagesResult,
  SnapshotCsatScoreResult,
  SnapshotDriverScoreResult,
  SnapshotDxiScoreResult,
  SnapshotImpactScoreResult,
  SnapshotScoresResponse,
  SnapshotWorkflowScoreResult,
} from "./snapshots.js";

const setToken = vi.fn();
const deleteToken = vi.fn();
const getToken = vi.fn();

vi.mock("../secrets.js", () => ({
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

describe("snapshots command", () => {
  const snapshotsResponse = {
    ok: true as const,
    snapshots: [
      {
        id: "MjUyNbaY",
        account_id: "ABCD",
        last_result_change_at: "2024-07-18T15:47:12.080Z",
        scheduled_for: "2024-06-16",
        completed_at: "2024-07-01T14:01:51.027Z",
        completed_count: 3077,
        deleted_at: null,
        total_count: 3686,
      },
      {
        id: "MTY5NwTaY",
        account_id: "ABCD",
        last_result_change_at: "2023-11-01T08:19:50.105Z",
        scheduled_for: "2023-10-01",
        completed_at: "2023-10-16T11:43:18.382Z",
        completed_count: 0,
        deleted_at: null,
        total_count: 3580,
      },
    ],
  };

  const driverCommentsResponse = {
    ok: true as const,
    driver_comments: [
      {
        email: "jane@company.com",
        text: "Deploys feel slower than they should.",
        timestamp: "1747162878.402226",
        item_id: "MTQ2",
        item_name: "Ease of release",
        snapshot_id: "MjUyNbaY",
        team_id: "NTA4Nzc",
        team_name: "Core Data",
      },
    ],
    response_metadata: {
      next_cursor: "next-driver-cursor",
    },
  };

  const csatCommentsResponse = {
    ok: true as const,
    csat_comments: [
      {
        email: "jane@company.com",
        text: "The platform is easy to use.",
        timestamp: "1747162878.402226",
        item_id: "MTQ3",
        item_name: "CSAT",
        snapshot_id: "MjUyNbaY",
        team_id: "NTA4Nzc",
        team_name: "Core Data",
      },
    ],
    response_metadata: {
      next_cursor: "next-csat-cursor",
    },
  };

  const snapshotInfoResponse = {
    ok: true as const,
    snapshot: {
      team_scores: [
        {
          snapshot_team: {
            id: "NTI0MjY",
            name: "Machine Learning",
            team_id: "NTA1OTM",
            parent: true,
            parent_id: "NTI0MjQ",
            ancestors: ["LTE", "NTI0MjY", "NTI0MjQ"],
          },
          item_id: "MTQ2",
          item_type: "factor",
          item_name: "Ease of release",
          response_count: 210,
          score: 60,
          contributor_count: 363,
          vs_prev: null,
          vs_org: null,
          vs_50th: 6,
          vs_75th: -8,
          vs_90th: -23,
        },
      ],
    },
  };

  const snapshotTeamsResponse = {
    ok: true as const,
    snapshot_teams: [
      {
        id: "root-team",
        name: "Platform",
        team_id: "team-root",
        is_parent: true,
        parent_id: null,
        manager: {
          id: "user-1",
          name: "Jane Manager",
          email: "jane@example.com",
        },
      },
      {
        id: "child-team",
        name: "Application Services",
        team_id: "team-child",
        is_parent: false,
        parent_id: "root-team",
        manager: null,
      },
      {
        id: "sibling-team",
        name: "Data Platform",
        team_id: "team-sibling",
        is_parent: false,
        parent_id: "root-team",
        manager: null,
      },
    ],
  };

  const workflowScoresResponse = {
    ok: true as const,
    filters: {
      snapshot: {
        id: "MjUyNbaY",
        scheduled_for: "2024-06-16",
        completed_at: "2024-07-01T14:01:51.027Z",
        completed_count: 3077,
        total_count: 3686,
      },
      teams: [],
      snapshot_teams: [],
      groups: [],
      branches: [],
      attribute_groups: [],
    },
    results: [],
  } satisfies SnapshotScoresResponse<SnapshotWorkflowScoreResult>;

  // Fixtures mirror the app's serializers: every result in one response
  // shares the same filtered cohort, so the hidden flag is uniform within a
  // response for workflows and DXI. Scores agree with the counts below.
  const buildTimeOptions = [
    { label: "Under 5 minutes", value: 5 },
    { label: "5-15 minutes", value: 10 },
  ];
  const reviewWaitOptions = [
    { label: "Under 1 hour", value: 0.5 },
    { label: "1-4 hours", value: 2.5 },
  ];

  const workflowScoresWithResultsResponse = {
    ...workflowScoresResponse,
    results: [
      {
        workflow: {
          id: "wf-build",
          name: "Build time",
          prompt: "How long do builds take?",
          options: buildTimeOptions,
          unit: "minutes",
          lower_is_better: true,
          benchmark: {
            name: "Industry",
            p_50: 12,
            p_75: 8,
            p_90: 5,
            year: 2024,
          },
          related_drivers: [],
        },
        // (5 * 42 + 10 * 17) / 59, rounded to 4 places
        score: 6.4407,
        distribution: [
          { ...buildTimeOptions[0], count: 42 },
          { ...buildTimeOptions[1], count: 17 },
        ],
        total_respondents: 59,
        total_cohort: 80,
        hidden: false,
      },
      {
        workflow: {
          id: "wf-review",
          name: "Review wait time",
          prompt: "How long do you wait for review?",
          options: reviewWaitOptions,
          unit: "hours",
          lower_is_better: true,
          benchmark: null,
          related_drivers: [{ id: "drv-review", name: "Code review" }],
        },
        // (0.5 * 30 + 2.5 * 29) / 59, rounded to 4 places
        score: 1.4831,
        distribution: [
          { ...reviewWaitOptions[0], count: 30 },
          { ...reviewWaitOptions[1], count: 29 },
        ],
        total_respondents: 59,
        total_cohort: 80,
        hidden: false,
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotWorkflowScoreResult>;

  const workflowScoresHiddenResponse = {
    ...workflowScoresResponse,
    results: workflowScoresWithResultsResponse.results.map((result) => ({
      ...result,
      score: null,
      distribution: null,
      total_respondents: 2,
      total_cohort: 3,
      hidden: true,
    })),
  } satisfies SnapshotScoresResponse<SnapshotWorkflowScoreResult>;

  const scoresFilters = workflowScoresResponse.filters;

  const csatScoresResponse = {
    ok: true as const,
    filters: scoresFilters,
    results: [
      {
        csat: {
          id: "csat-ci",
          name: "CI service",
          prompt: "How satisfied are you with CI?",
          target_role: "all",
        },
        // 2 of 5 non-N/A answers were satisfied or very satisfied
        score: 40,
        distribution: {
          very_dissatisfied_count: 1,
          dissatisfied_count: 1,
          neutral_count: 1,
          satisfied_count: 1,
          very_satisfied_count: 1,
          idk_na_count: 2,
        },
        hidden: false,
      },
      {
        csat: {
          id: "csat-wiki",
          name: "Wiki",
          prompt: "How satisfied are you with the wiki?",
          target_role: "all",
        },
        // Visible, but every answer was N/A so there is no score
        score: null,
        distribution: {
          very_dissatisfied_count: 0,
          dissatisfied_count: 0,
          neutral_count: 0,
          satisfied_count: 0,
          very_satisfied_count: 0,
          idk_na_count: 7,
        },
        hidden: false,
      },
      {
        csat: {
          id: "csat-docs",
          name: "Docs portal",
          prompt: "How satisfied are you with docs?",
          target_role: "dev",
        },
        score: null,
        distribution: null,
        hidden: true,
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotCsatScoreResult>;

  const deepWorkBenchmark = {
    name: "Industry",
    p_50: 60,
    p_75: 70,
    p_90: 80,
    year: 2024,
  };

  const driverScoresResponse = {
    ok: true as const,
    filters: scoresFilters,
    results: [
      {
        driver: {
          id: "drv-deep",
          name: "Deep work",
          prompt: "How often can you focus?",
          target_role: "dev",
          benchmark: deepWorkBenchmark,
          related_workflows: [
            { id: "wf-meetings", name: "Meeting load" },
            { id: "wf-interruptions", name: "Interruption frequency" },
          ],
        },
        // 5-point scale: 100 * (10 + 6) / 30 non-N/A answers
        score: 53,
        distribution: {
          never_count: 2,
          rarely_count: 4,
          sometimes_count: 8,
          very_often_count: 10,
          always_count: 6,
          idk_na_count: 1,
        },
        hidden: false,
        total_votes: 12,
      },
      {
        driver: {
          id: "drv-review",
          name: "Code review",
          prompt: "How is code review?",
          target_role: "dev",
          benchmark: null,
          related_workflows: [{ id: "wf-review", name: "Review wait time" }],
        },
        // 3-point scale: 100 * 20 / 34 non-N/A answers
        score: 59,
        distribution: {
          bad_count: 4,
          so_so_count: 10,
          good_count: 20,
          idk_na_count: 1,
        },
        hidden: false,
        total_votes: 8,
      },
      {
        driver: {
          id: "drv-docs",
          name: "Documentation",
          prompt: "How is documentation?",
          target_role: "nondev",
          benchmark: null,
          related_workflows: [{ id: "wf-docs", name: "Docs search time" }],
        },
        score: null,
        distribution: null,
        hidden: true,
        total_votes: null,
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotDriverScoreResult>;

  const speedOptions = [
    { label: "Very slow", value: 1 },
    { label: "Slow", value: 2 },
    { label: "Moderate", value: 3 },
    { label: "Fast", value: 4 },
    { label: "Very fast", value: 5 },
  ];
  const qualityOptions = [
    { label: "Very poor", value: 1 },
    { label: "Poor", value: 2 },
    { label: "Acceptable", value: 3 },
    { label: "Good", value: 4 },
    { label: "Very good", value: 5 },
  ];

  const impactScoresResponse = {
    ok: true as const,
    filters: scoresFilters,
    results: [
      {
        impact: {
          id: "imp-speed",
          name: "Speed",
          prompt:
            "How would you rate the speed at which your team delivers software?",
          target_role: "all",
          benchmark: {
            name: "Industry",
            p_50: 45,
            p_75: 55,
            p_90: 65,
            year: 2024,
          },
          options: speedOptions,
          scoring_method: "Percent favorable",
          lower_is_better: false,
        },
        // 100 * (6 + 4) favorable / 20 non-N/A answers
        score: 50,
        distribution: [
          { ...speedOptions[0], count: 2 },
          { ...speedOptions[1], count: 3 },
          { ...speedOptions[2], count: 5 },
          { ...speedOptions[3], count: 6 },
          { ...speedOptions[4], count: 4 },
          { label: "I don't know / N/A", value: null, count: 2 },
        ],
        hidden: false,
      },
      {
        impact: {
          id: "imp-quality",
          name: "Quality",
          prompt:
            "How would you rate the technical stability of your product area?",
          target_role: "all",
          benchmark: null,
          options: qualityOptions,
          scoring_method: "Percent favorable",
          lower_is_better: false,
        },
        score: null,
        distribution: null,
        hidden: true,
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotImpactScoreResult>;

  const allocationPercentagesResponse = {
    ok: true as const,
    filters: scoresFilters,
    results: [
      {
        question: {
          id: "q-alloc",
          prompt: "How is your time allocated?",
          core: true,
          custom: false,
          target_role: "all",
        },
        items: [
          {
            id: "item-features",
            name: "New features",
            description: null,
            bucket: "innovation",
            percentage: 62.5,
          },
          {
            id: "item-ktlo",
            name: "KTLO",
            description: "Keep the lights on",
            bucket: "ktlo",
            percentage: 37.5,
          },
        ],
        total_respondents: 40,
        na_count: 3,
        hidden: false,
      },
      {
        question: {
          id: "q-custom",
          prompt: "Custom allocation question",
          core: false,
          custom: true,
          target_role: "dev",
        },
        items: [
          {
            id: "item-custom",
            name: "Platform migration",
            description: null,
            bucket: null,
            percentage: null,
          },
        ],
        total_respondents: 1,
        na_count: 0,
        hidden: true,
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotAllocationPercentagesResult>;

  const dxiScoresResponse = {
    ok: true as const,
    filters: scoresFilters,
    results: [
      {
        is_five_point_scale: true,
        // Average of the contributing driver scores
        score: 62,
        hidden: false,
        drivers: [
          {
            id: "drv-deep",
            name: "Deep work",
            prompt: "How often can you focus?",
            target_role: "dev",
            score: 53,
            benchmark: deepWorkBenchmark,
          },
          {
            id: "drv-docs",
            name: "Documentation",
            prompt: "How is documentation?",
            target_role: "dev",
            score: 71,
            benchmark: null,
          },
        ],
      },
      {
        is_five_point_scale: false,
        score: 59,
        hidden: false,
        drivers: [
          {
            id: "drv-review",
            name: "Code review",
            prompt: "How is code review?",
            target_role: "dev",
            score: 59,
            benchmark: null,
          },
        ],
      },
    ],
  } satisfies SnapshotScoresResponse<SnapshotDxiScoreResult>;

  // The DXI threshold applies to the whole filtered cohort, so hiding nulls
  // every score in the response while keeping the driver metadata
  const dxiScoresHiddenResponse = {
    ...dxiScoresResponse,
    results: dxiScoresResponse.results.map((result) => ({
      ...result,
      score: null,
      hidden: true,
      drivers: result.drivers.map((driver) => ({ ...driver, score: null })),
    })),
  } satisfies SnapshotScoresResponse<SnapshotDxiScoreResult>;

  it("lists snapshot CSAT comments in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(csatCommentsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatComments",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.csatComments.list?id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    expect(stdoutWrites.join("")).toContain("Snapshot CSAT Comments");
    expect(stdoutWrites.join("")).toContain("Next cursor");
    expect(stdoutWrites.join("")).toContain("next-csat-cursor");
    expect(stdoutWrites.join("")).toContain(
      "https://app.example.com/snapshots/MjUyNbaY/csat/comments",
    );
    expect(stdoutWrites.join("")).toContain("CSAT");
    expect(stdoutWrites.join("")).toContain("Core Data");
    expect(stdoutWrites.join("")).toContain("The platform is easy to use.");
  });

  it("prints the snapshots csatComments API response with --json", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(csatCommentsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "snapshots",
      "csatComments",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(csatCommentsResponse);
  });

  it("passes CSAT comments --cursor and --limit to the API", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: true,
            csat_comments: [],
            response_metadata: { next_cursor: null },
          }),
          { status: 200 },
        ),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatComments",
      "list",
      "--id",
      "MjUyNbaY",
      "--cursor",
      "xuvkgfq9t0ty",
      "--limit",
      "100",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.csatComments.list?id=MjUyNbaY&cursor=xuvkgfq9t0ty&limit=100",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("rejects CSAT comments --limit values above 100", async () => {
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatComments",
      "list",
      "--id",
      "MjUyNbaY",
      "--limit",
      "101",
    ]);

    expect(stderrWrites.join("")).toContain("--limit must be at most 100");
    expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
  });

  it("errors when snapshot CSAT comments are missing --id", async () => {
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "csatComments", "list"]);

    expect(stderrWrites.join("")).toContain("--id is required");
    expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
  });

  it("gets snapshot info in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotInfoResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "info", "--id", "MjUyNbaY"]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.info?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    expect(stdoutWrites.join("")).toContain("Snapshot Information");
    expect(stdoutWrites.join("")).toContain(
      "https://app.example.com/snapshots/MjUyNbaY/drivers",
    );
    expect(stdoutWrites.join("")).toContain("Machine Learning");
    expect(stdoutWrites.join("")).toContain("Team ID");
    expect(stdoutWrites.join("")).toContain("item_name");
    expect(stdoutWrites.join("")).toContain("Response count");
    expect(stdoutWrites.join("")).toContain("Ease of release");
    expect(stdoutWrites.join("")).toContain("60");
    expect(stdoutWrites.join("")).toContain("Benchmarks");
    expect(stdoutWrites.join("")).toContain("vs_prev");
    expect(stdoutWrites.join("")).toContain("vs_90th");
    expect(stdoutWrites.join("")).toContain("-23");
    expect(stdoutWrites.join("")).toContain("Response count: 210");
    expect(stdoutWrites.join("")).toContain("| vs_prev   | (None) |");
    expect(stdoutWrites.join("")).toContain("| vs_org    | (None) |");
    expect(stdoutWrites.join("")).not.toContain("Snapshot team ID");
    expect(stdoutWrites.join("")).not.toContain("Parent ID");
    expect(stdoutWrites.join("")).not.toContain("Contributors");
  });

  it("prints the snapshot info API response with --json", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotInfoResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "snapshots",
      "info",
      "--id",
      "MjUyNbaY",
    ]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(snapshotInfoResponse);
  });

  it("errors when snapshot info is missing --id", async () => {
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "info"]);

    expect(stderrWrites.join("")).toContain("--id is required");
    expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
  });

  it("lists snapshots in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "list"]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.list?ordering=completed_at",
      expect.objectContaining({ method: "GET" }),
    );
    expect(stdoutWrites.join("")).toContain("Snapshots");
    expect(stdoutWrites.join("")).toContain("MjUyNbaY");
    expect(stdoutWrites.join("")).toContain("2024-06-16");
    expect(stdoutWrites.join("")).toContain("Web link");
    expect(stdoutWrites.join("")).toContain(
      "https://app.example.com/snapshots/MjUyNbaY/drivers",
    );
    expect(stdoutWrites.join("")).toContain("3077");
    expect(stdoutWrites.join("")).toContain("0");
  });

  it("prints the snapshots list API response with --json", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run(["node", "dx", "--json", "snapshots", "list"]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(snapshotsResponse);
  });

  it("lists snapshot driver comments in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(driverCommentsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "driverComments",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.driverComments.list?id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    expect(stdoutWrites.join("")).toContain("Snapshot Driver Comments");
    expect(stdoutWrites.join("")).toContain("Next cursor");
    expect(stdoutWrites.join("")).toContain("next-driver-cursor");
    expect(stdoutWrites.join("")).toContain(
      "https://app.example.com/snapshots/MjUyNbaY/drivers/comments",
    );
    expect(stdoutWrites.join("")).toContain("Ease of release");
    expect(stdoutWrites.join("")).toContain("Core Data");
    expect(stdoutWrites.join("")).toContain(
      "Deploys feel slower than they should.",
    );
  });

  it("prints the snapshots driverComments API response with --json", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(driverCommentsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "snapshots",
      "driverComments",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(driverCommentsResponse);
  });

  it("passes driver comments --cursor and --limit to the API", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: true,
            driver_comments: [],
            response_metadata: { next_cursor: null },
          }),
          { status: 200 },
        ),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "driverComments",
      "list",
      "--id",
      "MjUyNbaY",
      "--cursor",
      "xuvkgfq9t0ty",
      "--limit",
      "25",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.driverComments.list?id=MjUyNbaY&cursor=xuvkgfq9t0ty&limit=25",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("renders comments when the response uses the comments key", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: true,
            comments: [
              {
                email: "jane@company.com",
                comment: "Tests could be faster.",
                item_name: "Build speed",
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "driverComments",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(stdoutWrites.join("")).toContain("Build speed");
    expect(stdoutWrites.join("")).toContain("Tests could be faster.");
  });

  it("lists snapshot teams in tree order in human-readable output", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotTeamsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "snapshotTeams",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.snapshotTeams.list?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    const output = stdoutWrites.join("");
    expect(output).toContain("Snapshot Teams");
    expect(output).toContain("Displaying 3 teams.");
    expect(output).toContain("snapshot_team_ids");
    expect(output).toContain("Platform");
    expect(output).toContain("Application Services");
    expect(output).toContain("Data Platform");
    expect(output).toContain("Snapshot Team ID");
    expect(output).toContain("child-team");
    expect(output).toContain("team-child");
    expect(output).toContain("Jane Manager <jane@example.com> (user-1)");
    expect(output).toContain("(None)");
    expect(output.indexOf("Platform")).toBeLessThan(
      output.indexOf("Application Services"),
    );
    expect(output.indexOf("Application Services")).toBeLessThan(
      output.indexOf("Data Platform"),
    );
  });

  it("prints the snapshots teams API response with --json", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(snapshotTeamsResponse), {
          status: 200,
        }),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "snapshots",
      "snapshotTeams",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(JSON.parse(stdoutWrites.join(""))).toEqual(snapshotTeamsResponse);
  });

  it("lists snapshot workflow scores in human-readable output", async () => {
    stubScoresFetch(workflowScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "workflowScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.workflowScores?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    expect(stdoutWrites.join("")).toContain("Snapshot Workflow Scores");
    expect(stdoutWrites.join("")).toContain("Displaying 0 workflows.");
    expect(stdoutWrites.join("")).toContain(
      "No workflow scores were returned for this snapshot.",
    );
  });

  it("renders visible workflow scores without a web link", async () => {
    process.env.DX_WEB_BASE_URL = "https://app.example.com";
    stubScoresFetch(workflowScoresWithResultsResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "workflowScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    const [build, review] = stdoutWrites.join("").split("Review wait time");
    expect(build).toContain("Displaying 2 workflows.");
    expect(build).toContain("Build time");
    expect(build).toMatch(/Score:\s+6\.4407/);
    expect(build).toMatch(/Respondents:\s+59/);
    expect(build).toMatch(/Cohort size:\s+80/);
    expect(build).toContain("Industry (2024) p50=12, p75=8, p90=5");
    expect(build).toContain("| Under 5 minutes | 5     | 42    |");
    expect(build).toContain("| 5-15 minutes    | 10    | 17    |");
    expect(build).toMatch(/Lower is better:\s+Yes/);
    expect(build).toMatch(/Related drivers:\s+\(None\)/);
    expect(review).toMatch(/Score:\s+1\.4831/);
    expect(review).toContain("| Under 1 hour | 0.5   | 30    |");
    expect(review).toMatch(/Related drivers:\s+Code review/);
    expect(stdoutWrites.join("")).not.toContain("Hidden");
    expect(stdoutWrites.join("")).not.toContain("https://app.example.com");
  });

  it("explains hidden workflow scores and suggests broadening filters", async () => {
    stubScoresFetch({
      ...workflowScoresHiddenResponse,
      filters: {
        ...scoresFilters,
        teams: [{ id: "MTExNDg5", name: "Platform" }],
      },
    });

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "workflowScores",
      "list",
      "--id",
      "MjUyNbaY",
      "--team-ids",
      "MTExNDg5",
    ]);

    const output = stdoutWrites.join("");
    expect(output).toMatch(/Teams:\s+Platform/);
    expect(output).toContain("Displaying 2 workflows.");
    expect(output).toContain("Build time");
    expect(output).toContain("Review wait time");
    expect(output.match(/Hidden: too few responses/g)).toHaveLength(2);
    expect(output).toContain(
      "Hidden: too few responses to meet the account's minimum reporting threshold. Check the filter IDs or broaden the filters.",
    );
    expect(output).not.toContain("wf-build");
    expect(output).not.toContain("Distribution");
    expect(output).not.toContain("Related drivers");
  });

  it("passes workflow scores filter options to the API", async () => {
    stubScoresFetch(workflowScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "--json",
      "snapshots",
      "workflowScores",
      "list",
      "--id",
      "MjUyNbaY",
      "--team-ids",
      "team-1, team-2",
      "--snapshot-team-ids",
      "snapshot-team-1",
      "--group-ids",
      "group-1",
      "--branch-ids",
      "branch-1,branch-2",
      "--attribute-ids",
      "attribute-1,attribute-2",
    ]);

    const url = new URL(vi.mocked(fetch).mock.calls[0][0] as string);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      snapshot_id: "MjUyNbaY",
      team_ids: "team-1,team-2",
      snapshot_team_ids: "snapshot-team-1",
      group_ids: "group-1",
      branch_ids: "branch-1,branch-2",
      attribute_ids: "attribute-1,attribute-2",
    });
  });

  it("surfaces workflow scores invalid argument details when the API rejects the request", async () => {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: "invalid_arguments",
            error_details: {
              snapshot_id: "Must be a valid snapshot id",
            },
          }),
          { status: 400 },
        ),
      ),
    );

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "workflowScores",
      "list",
      "--id",
      "not-a-real-id",
    ]);

    expect(stderrWrites.join("")).toContain(
      "status code 400: invalid_arguments",
    );
    expect(stderrWrites.join("")).toContain(
      '"snapshot_id": "Must be a valid snapshot id"',
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("errors when snapshot teams are missing --id", async () => {
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "snapshotTeams", "list"]);

    expect(stderrWrites.join("")).toContain("--id is required");
    expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
  });

  it("errors when snapshot driver comments are missing --id", async () => {
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    const { run } = await import("../cli.js");
    await run(["node", "dx", "snapshots", "driverComments", "list"]);

    expect(stderrWrites.join("")).toContain("--id is required");
    expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
  });

  function stubScoresFetch(response: unknown): void {
    process.env.DX_API_BASE_URL = "https://api.example.com";
    getToken.mockReturnValue("token-123");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(response), { status: 200 }),
        ),
    );
  }

  it("lists snapshot CSAT scores in human-readable output", async () => {
    stubScoresFetch(csatScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.csatScores?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    const [scored, unscored, hidden] = stdoutWrites
      .join("")
      .split(/Wiki|Docs portal/);
    expect(scored).toContain("Snapshot CSAT Scores");
    expect(scored).toContain("Displaying 3 CSAT items.");
    expect(scored).toContain("CI service");
    expect(scored).toMatch(/Score:\s+40%/);
    expect(scored).toMatch(/Target role:\s+all/);
    expect(scored).toContain("| Very dissatisfied  | 1     |");
    expect(scored).toContain("| I don't know / N/A | 2     |");
    // Visible but every answer was N/A: explain the missing score
    expect(unscored).toMatch(/Score:\s+Unavailable \(no scored answers\)/);
    expect(unscored).toContain("| I don't know / N/A | 7     |");
    expect(hidden).toContain(
      "Hidden: too few responses to meet the account's minimum reporting threshold.",
    );
    expect(hidden).not.toContain("broaden");
    expect(hidden).not.toContain("csat-docs");
  });

  it("lists snapshot driver scores in human-readable output", async () => {
    stubScoresFetch(driverScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "driverScores",
      "list",
      "--id",
      "MjUyNbaY",
      "--branch-ids",
      "MQ",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.driverScores?snapshot_id=MjUyNbaY&branch_ids=MQ",
      expect.objectContaining({ method: "GET" }),
    );
    const [fivePoint, threePoint, hidden] = stdoutWrites
      .join("")
      .split(/Code review|Documentation/);
    expect(fivePoint).toContain("Snapshot Driver Scores");
    expect(fivePoint).toContain("Displaying 3 drivers.");
    expect(fivePoint).toContain("Deep work");
    expect(fivePoint).toMatch(/Score:\s+53/);
    expect(fivePoint).toMatch(/Votes:\s+12/);
    expect(fivePoint).toMatch(/Target role:\s+dev/);
    expect(fivePoint).toContain("Industry (2024) p50=60, p75=70, p90=80");
    expect(fivePoint).toContain("| Never              | 2     |");
    expect(fivePoint).toContain("| Very often         | 10    |");
    expect(fivePoint).toContain("| Always             | 6     |");
    expect(fivePoint).toContain("| I don't know / N/A | 1     |");
    expect(fivePoint).not.toContain("So-so");
    expect(fivePoint).toMatch(
      /Related workflows:\s+Meeting load, Interruption frequency/,
    );
    expect(threePoint).toMatch(/Score:\s+59/);
    expect(threePoint).toMatch(/Related workflows:\s+Review wait time/);
    expect(threePoint).toContain("| Bad                | 4     |");
    expect(threePoint).toContain("| So-so              | 10    |");
    expect(threePoint).toContain("| Good               | 20    |");
    expect(threePoint).not.toContain("Never");
    expect(hidden).toContain("Hidden: too few responses");
    expect(hidden).not.toContain("drv-docs");
    expect(hidden).not.toContain("Docs search time");
  });

  it.each([
    ["driverScores", driverScoresResponse, "Related workflows"],
    ["workflowScores", workflowScoresWithResultsResponse, "Related drivers"],
  ] as const)(
    "renders %s from an API that predates related items",
    async (commandName, response, term) => {
      stubScoresFetch(
        JSON.parse(
          JSON.stringify(response, (key, value) =>
            key === "related_workflows" || key === "related_drivers"
              ? undefined
              : value,
          ),
        ),
      );

      const { run } = await import("../cli.js");
      await run([
        "node",
        "dx",
        "snapshots",
        commandName,
        "list",
        "--id",
        "MjUyNbaY",
      ]);

      const output = stdoutWrites.join("");
      expect(output).toMatch(/Score:\s+\d/);
      expect(output).not.toContain(term);
    },
  );

  it("lists snapshot impact scores in human-readable output", async () => {
    stubScoresFetch(impactScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "impactScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.impactScores?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    const [visible, hidden] = stdoutWrites.join("").split("Quality");
    expect(visible).toContain("Snapshot Impact Scores");
    expect(visible).toContain("Displaying 2 impacts.");
    expect(visible).toContain("Speed");
    expect(visible).toMatch(/Score:\s+50\n/);
    expect(visible).toMatch(/Target role:\s+all/);
    expect(visible).toMatch(/Scoring method:\s+Percent favorable/);
    expect(visible).toMatch(/Lower is better:\s+No/);
    expect(visible).toContain("Industry (2024) p50=45, p75=55, p90=65");
    expect(visible).toContain("| Very slow          | 1      | 2     |");
    expect(visible).toContain("| Very fast          | 5      | 4     |");
    expect(visible).toContain("| I don't know / N/A | (None) | 2     |");
    expect(hidden).toContain("Hidden: too few responses");
    expect(hidden).not.toContain("imp-quality");
    expect(hidden).not.toContain("Very poor");
  });

  it("lists snapshot allocation percentages in human-readable output", async () => {
    stubScoresFetch(allocationPercentagesResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "allocationPercentages",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.allocationPercentages?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    const [visible, hidden] = stdoutWrites
      .join("")
      .split("Custom allocation question");
    expect(visible).toContain("Snapshot Allocation Percentages");
    expect(visible).toContain("Displaying 2 questions.");
    expect(visible).toContain("How is your time allocated?");
    expect(visible).toMatch(/Core:\s+Yes/);
    expect(visible).toMatch(/Respondents:\s+40/);
    expect(visible).toMatch(/N\/A count:\s+3/);
    expect(visible).toContain("| New features | innovation | 62.5%      |");
    expect(visible).toContain("| KTLO         | ktlo       | 37.5%      |");
    expect(visible).not.toContain("Keep the lights on");
    expect(hidden).toContain("Hidden: too few responses");
    expect(hidden).not.toContain("q-custom");
    expect(hidden).not.toContain("Platform migration");
  });

  it("lists snapshot DXI scores in human-readable output", async () => {
    stubScoresFetch(dxiScoresResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "dxiScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/snapshots.dxiScores?snapshot_id=MjUyNbaY",
      expect.objectContaining({ method: "GET" }),
    );
    const [fivePoint, threePoint] = stdoutWrites
      .join("")
      .split("DXI (3-point scale)");
    expect(fivePoint).toContain("Snapshot DXI Scores");
    expect(fivePoint).not.toContain("Displaying");
    expect(fivePoint).toContain("DXI (5-point scale)");
    expect(fivePoint).toMatch(/Score:\s+62/);
    expect(fivePoint).toContain(
      "| Deep work     | drv-deep  | 53    | 60     | 70     | 80     |",
    );
    expect(fivePoint).toContain(
      "| Documentation | drv-docs  | 71    | (None) | (None) | (None) |",
    );
    expect(threePoint).toMatch(/Score:\s+59/);
    expect(threePoint).toContain("| Code review | drv-review | 59    |");
    expect(stdoutWrites.join("")).not.toContain("Hidden");
  });

  it("explains hidden DXI scores", async () => {
    stubScoresFetch(dxiScoresHiddenResponse);

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "dxiScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    const output = stdoutWrites.join("");
    expect(output).toContain("DXI (5-point scale)");
    expect(output).toContain("DXI (3-point scale)");
    expect(output.match(/Hidden: too few responses/g)).toHaveLength(2);
    expect(output).not.toContain("Drivers");
    expect(output).not.toContain("drv-deep");
  });

  it("renders the DXI scores empty state", async () => {
    stubScoresFetch({ ...dxiScoresResponse, results: [] });

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "dxiScores",
      "list",
      "--id",
      "MjUyNbaY",
    ]);

    expect(stdoutWrites.join("")).toContain(
      "No DXI scores were returned for this snapshot.",
    );
  });

  it("shows where to find IDs and the main-branch rule in DXI scores help", async () => {
    vi.spyOn(process, "exit").mockImplementation(((
      code?: string | number | null,
    ) => {
      throw new Error(`process.exit called with ${code}`);
    }) as typeof process.exit);

    const { run } = await import("../cli.js");
    await expect(
      run(["node", "dx", "snapshots", "dxiScores", "list", "--help"]),
    ).rejects.toThrow("process.exit called with 0");

    const output = stdoutWrites.join("").replace(/\s+/g, " ");
    expect(output).toContain("Find snapshot IDs with `dx snapshots list`");
    expect(output).toContain(
      "`dx snapshots snapshotTeams list --id <snapshot_id>`",
    );
    expect(output).toContain("attribute IDs from `dx attributeGroups list`");
    expect(output).toContain("Results marked hidden have too few responses");
    expect(output).toContain(
      "--branch-ids must include the snapshot's main branch",
    );
    expect(output).toContain("dx snapshots dxiScores list --id MjUyNbaY");
  });

  it("suggests checking filters when a filtered score request has no results", async () => {
    stubScoresFetch({
      ...csatScoresResponse,
      filters: {
        ...scoresFilters,
        attribute_groups: [
          {
            id: "ag-1",
            name: "Location",
            type: "admin_managed",
            attributes: [{ id: "NzI4OA", name: "Remote" }],
          },
        ],
      },
      results: [],
    });

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatScores",
      "list",
      "--id",
      "MjUyNbaY",
      "--attribute-ids",
      "NzI4OA",
    ]);

    const output = stdoutWrites.join("");
    expect(output).toMatch(/Attributes:\s+Location: Remote/);
    expect(output).toContain(
      "No CSAT scores were returned for this snapshot. Check the filter IDs or broaden the filters.",
    );
  });

  it("still hints at the filters when the API does not recognize the IDs", async () => {
    // An unknown attribute ID echoes back as no filter at all
    stubScoresFetch({ ...csatScoresResponse, results: [] });

    const { run } = await import("../cli.js");
    await run([
      "node",
      "dx",
      "snapshots",
      "csatScores",
      "list",
      "--id",
      "MjUyNbaY",
      "--attribute-ids",
      "bogus",
    ]);

    const output = stdoutWrites.join("");
    expect(output).not.toContain("Attributes:");
    expect(output).toContain(
      "No CSAT scores were returned for this snapshot. Check the filter IDs or broaden the filters.",
    );
  });

  const scoreCommands = [
    ["allocationPercentages", allocationPercentagesResponse],
    ["csatScores", csatScoresResponse],
    ["driverScores", driverScoresResponse],
    ["dxiScores", dxiScoresResponse],
    ["impactScores", impactScoresResponse],
    ["workflowScores", workflowScoresWithResultsResponse],
  ] as const;

  it.each(scoreCommands)(
    "prints the snapshots %s API response with --json",
    async (commandName, response) => {
      stubScoresFetch(response);

      const { run } = await import("../cli.js");
      await run([
        "node",
        "dx",
        "--json",
        "snapshots",
        commandName,
        "list",
        "--id",
        "MjUyNbaY",
      ]);

      expect(JSON.parse(stdoutWrites.join(""))).toEqual(response);
    },
  );

  it.each(scoreCommands)(
    "errors when snapshot %s is missing --id",
    async (commandName) => {
      const exitSpy = vi
        .spyOn(process, "exit")
        .mockImplementation(() => undefined as never);

      const { run } = await import("../cli.js");
      await run(["node", "dx", "snapshots", commandName, "list"]);

      expect(stderrWrites.join("")).toContain("--id is required");
      expect(exitSpy).toHaveBeenCalledWith(EXIT_CODES.ARGUMENT_ERROR);
    },
  );
});
