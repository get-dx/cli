# Snapshot Analysis

Use the `dx` CLI snapshot endpoints to turn one snapshot into a concise insight report.

## Terms

- **Snapshot**: A completed DX Snapshot survey/reporting cycle. Use `dx snapshots list --json` for IDs, timing, and completion counts before choosing one to analyze.
- **Snapshot team**: A team record frozen at the time of the snapshot. The Snapshot Team `id` is only valid within that snapshot and feeds score endpoint `snapshot_team_ids` filters. `snapshot_team.is_parent` identifies parent-rollup rows; `snapshot_team.team_id` links back to the stable DX team.
- **Snapshot item**: A scored question or metric included in the snapshot. `snapshot.snapshot_items` groups item metadata into `factors`, `csat`, and `kpis`.
- **Developer Experience Index (DXI)**: The overall developer-experience score, calculated from driver scores out of 100. Treat it as a baseline for quarterly progress and as an impact/ROI framing device. Fetch with `dx snapshots dxiScores list`.
- **Driver / factor**: A developer-experience driver. Product-facing docs and reports call these drivers; the API uses `factor` as the `item_type` and stores metadata in `snapshot_items.factors`. Fetch filtered driver scores with `dx snapshots driverScores list`. Each driver's `related_workflows` lists the workflows that quantify it.
- **CSAT**: A satisfaction item, commonly for internal tools or services. CSAT score rows use `item_type: "csat"`, filtered CSAT scores come from `dx snapshots csatScores list`, and CSAT comments come from `dx snapshots csatComments list`.
- **Impact**: An outcome question such as speed, quality, or time loss. Fetch with `dx snapshots impactScores list`; `lower_is_better` tells you which direction is good.
- **Allocation**: How respondents split their time across work categories such as new features and KTLO. Fetch with `dx snapshots allocationPercentages list`.
- **KPI**: A key performance indicator included in the snapshot results. KPI score rows use `item_type: "kpi"` and metadata comes from `snapshot_items.kpis`.
- **Workflow**: A snapshot workflow question measuring a specific activity or friction point, such as build time, review wait time, interruption frequency, meeting load, rework, or time saved with AI. Fetch with `dx snapshots workflowScores list`. Each workflow's `related_drivers` lists the drivers it quantifies.
- **Workflow score**: The cohort's result for one workflow in the workflow's `unit` (e.g. hours, times per day). Compare `score` against `workflow.benchmark` percentiles using `workflow.lower_is_better`.
- **Team score**: One `snapshot.team_scores[]` row for a single snapshot team and snapshot item. Join `item_id` to `snapshot_items` to label the row.
- **Response count / contributor count**: Use these fields to judge signal strength and privacy sensitivity. Treat low-count rows cautiously.
- **Comparison fields**: `vs_prev`, `vs_org`, `vs_50th`, `vs_75th`, and `vs_90th` are deltas against the previous snapshot, the organization, and benchmark percentiles.
- **Comments**: Free-text survey feedback fetched separately from driver and CSAT comment endpoints. Use comments to explain score patterns, not to override the numeric data.
- **Triage**: The post-snapshot process of assigning driver follow-up status, commonly `Keep monitoring`, `Make improvements`, or `Needs support`. Triage updates are shared with teams; recommend statuses when useful, but do not submit them for the user.
- **Studies**: Targeted follow-up surveys used to investigate the "why" behind Snapshot trends for specific teams, roles, sentiment groups, or friction points.
- **PlatformX**: Real-time/event-driven feedback and usage intelligence for validating tools, tracking adoption, and measuring sentiment between Snapshot cycles.

## Audience Guidance

Adapt the analysis to the user's role. If the role is unclear, produce a balanced report that separates team-local actions from cross-team/systemic opportunities.

### Engineering managers

- Use the post-snapshot sequence for managers: check DXI, read and acknowledge team feedback, then triage driver results.
- Focus on the manager's team or team subtree when a team is specified. Compare that team against prior results, org results, and benchmarks, but keep the main narrative about what the manager can discuss and influence with their team.
- Lead with the strongest 2-4 signals: DXI baseline and movement, biggest strengths to preserve, biggest risks to investigate, and meaningful changes since the prior snapshot.
- Use driver votes/comments to identify top friction points. Mention heatmap-style patterns when a driver appears organization-wide versus team-specific.
- Convert drivers, CSAT, KPIs, and comments into concrete discussion prompts for the next team conversation. Prefer "ask the team about..." over unsupported root-cause claims.
- Use workflow scores to quantify the friction behind low drivers (e.g. a low "Deep work" driver alongside a high interruption-frequency workflow). Start from the driver's `related_workflows`. Lead with workflows where the team is worse than the `p_50` benchmark or where the distribution is heavily skewed toward the worst options.
- Filter workflow scores with `--snapshot-team-ids` for the manager's team. Treat `hidden` or low `total_respondents` workflows as inconclusive and do not compare them to the org.
- Turn workflow results into concrete asks: "the team reports X hours per week in meetings versus a p50 of Y; ask what could be cut".
- Recommend up to three initiatives, each tied to a driver, CSAT item, or KPI, with an owner, next step, expected behavior change, and metric to revisit next Snapshot.
- When triage is relevant, suggest statuses: `Keep monitoring` for healthy drivers, `Make improvements` for team-owned action, and `Needs support` for issues requiring leadership or cross-team help.
- Separate team-local follow-ups from issues that likely need help from platform, DevEx, leadership, or another owning group.
- Preserve trust and anonymity. Do not identify individuals, over-interpret comments from small populations, or treat low `response_count` rows as definitive.
- Do not like, reply to, or otherwise acknowledge comments in DX on the user's behalf unless the user explicitly asks and confirms that representational action.

### DevEx and platform teams

- Use the post-snapshot sequence for DevEx/platform teams: start with CSAT, check DXI, dig into relevant drivers, then suggest Studies or PlatformX for deeper follow-up.
- Start with CSAT when the audience owns tools, internal services, or platform capabilities. Use scores and CSAT comments to identify friction, track satisfaction over time, and determine whether CSAT items need to be configured before the next Snapshot.
- Use CSAT breakdowns to compare by team, previous Snapshot, and sample size. Use heatmap-style interpretation to detect anomalies, compare trends, and focus on teams or cohorts where satisfaction lags the org.
- Use DXI to identify areas for improvement, validate tooling investments, and tell the story of DevEx impact in terms of time saved, quality improvements, or measurable outcomes.
- Treat drivers (`item_type: "factor"`) as the broad developer-experience "why" signal. Review driver scores, trends, and comments, then cross-reference with CSAT to validate priorities.
- Include KPI items when present, especially impact, speed, quality, adoption, or time-loss measures that sharpen prioritization.
- Use workflow scores as the quantitative counterpart to drivers. Driver scores describe sentiment, while workflow scores represent time cost (build time, review wait time, local environment setup, time saved with AI).
- Compare workflow scores against benchmark percentiles to size the opportunity, then slice by `--group-ids`, `--branch-ids`, or `--attribute-ids` to find where friction concentrates.
- Group comments by platform domain, workflow, tool, or service when the data supports it. Call out whether a theme is broad, team-specific, or only weakly supported.
- Translate findings into product/roadmap opportunities: likely owner, affected audience, expected impact, and the metric or comment theme to monitor in the next Snapshot.
- Recommend Studies when the data shows a trend but not enough root-cause detail. Recommend PlatformX-style follow-up when the issue concerns tool adoption, POCs, usage, sentiment, or mid-cycle feedback.
- Distinguish systemic friction from team execution issues. Recommend partnership with engineering managers when a theme requires local context or behavior change.
- Avoid prioritizing solely by complaint volume. Weigh breadth, severity, benchmark gap, trend, contributor count, and whether the platform team can realistically influence the outcome.

## Workflow

1. Always list snapshots before analyzing one:

   ```bash
   dx snapshots list --json
   ```

2. Determine the target snapshot:
   - If the user already provided a snapshot ID or clearly identified a snapshot, continue with that ID after listing snapshots.
   - If no target snapshot was provided, show the available snapshots with enough context to choose, such as `id`, `scheduled_for`, `completed_at`, and counts. Then ask the user which snapshot ID to analyze. Do not continue until the user chooses one.

3. If the user needs to segment snapshot results by an attribute group first, fetch attribute groups and attribute value IDs:

   ```bash
   dx attributeGroups list
   dx attributeGroups list --json
   ```

   Use the returned attribute value IDs as the `attribute_ids` filter in downstream snapshot score queries.

4. Fetch snapshot scores:

   ```bash
   dx snapshots info --id <snapshot_id> --json
   ```

5. Optionally list snapshot teams when you need team scoping or Snapshot Team IDs for score filters:

   ```bash
   dx snapshots snapshotTeams list --id <snapshot_id>
   dx snapshots snapshotTeams list --id <snapshot_id> --json
   ```

   Use the Snapshot Team `id` values from this response for `snapshot_team_ids` filters on score endpoints. Use `team_id` when you need to inspect the stable DX team with `dx teams info`.

6. Fetch workflow scores:

   ```bash
   dx snapshots workflowScores list --id <snapshot_id> --json
   dx snapshots workflowScores list --id <snapshot_id> --team-ids <team_id1>,<team_id2> --json
   dx snapshots workflowScores list --id <snapshot_id> --snapshot-team-ids <snapshot_team_id1>,<snapshot_team_id2> --json
   dx snapshots workflowScores list --id <snapshot_id> --group-ids <group_id> --json
   dx snapshots workflowScores list --id <snapshot_id> --branch-ids <branch_id> --json
   dx snapshots workflowScores list --id <snapshot_id> --attribute-ids <attribute_id1>,<attribute_id2> --json
   ```

   All filters take comma-separated IDs. Attribute value IDs come from step 3 and Snapshot Team IDs come from step 5. A person must match every filter type supplied, and within a filter type any one of the listed IDs. Attribute filters apply per attribute group: values from the same group match any one of them, and values from different groups must all match.

   Skip results with `hidden: true`; their `score` is `null` because too few people responded. Compare `score` against `workflow.benchmark` using `workflow.lower_is_better`, and read `distribution[]` for how responses spread across the workflow's options. Each workflow has its own `unit`, so never sum or average scores across workflows. The `filters` object in the response echoes the names of the applied filters.

   `workflow.related_drivers` and `driver.related_workflows` are `{ id, name }` references. Match each `id` against the other command's `results` for the same snapshot, never against its own type, because a driver and a workflow can share an ID string. The lists depend on the snapshot, not the filters, so a related item can be missing from a filtered response. API versions that predate these fields omit them.

   The same filters work with the other score commands when you need a filtered view instead of the per-team rows from `dx snapshots info`:

   ```bash
   dx snapshots driverScores list --id <snapshot_id> --snapshot-team-ids <snapshot_team_id> --json
   dx snapshots csatScores list --id <snapshot_id> --json
   dx snapshots impactScores list --id <snapshot_id> --json
   dx snapshots dxiScores list --id <snapshot_id> --json
   dx snapshots allocationPercentages list --id <snapshot_id> --json
   ```

   Driver and CSAT distributions are count objects keyed by scale option (e.g. `good_count`, `satisfied_count`, `idk_na_count`). CSAT `score` is the percent of non-N/A answers rated 4 or 5. DXI returns one result per driver scale and rejects `--branch-ids` that omit the main branch. Allocation `items[].percentage` sums to 100 per question and `items[].bucket` is `innovation`, `ktlo`, or `null`; use `total_respondents - na_count` as the numeric denominator.

7. Interpret the snapshot info response:
   - Read score rows from `snapshot.team_scores`.
   - Read item metadata from `snapshot.snapshot_items`, which contains `factors`, `csat`, and `kpis` arrays.
   - Build an item lookup keyed by item ID so each score row can be labeled from `team_scores[].item_id` and `team_scores[].item_type`.
   - Treat `factor` as the API name for a snapshot driver. In user-facing analysis, call these "drivers" unless you are naming the raw API value.
   - `team_scores[].item_type` is always one of `factor`, `csat`, or `kpi`. Do not invent other item types. Note that `snapshot_items` uses plural collection keys (`factors`, `kpis`) but `item_type` uses singular enum values (`factor`, `kpi`).

8. Fetch all driver comments using pagination:

   ```bash
   dx snapshots driverComments list --id <snapshot_id> --limit 100 --json
   dx snapshots driverComments list --id <snapshot_id> --limit 100 --cursor <next_cursor> --json
   ```

   Continue until `response_metadata.next_cursor` is absent or null.

9. Fetch all CSAT comments using pagination:

   ```bash
   dx snapshots csatComments list --id <snapshot_id> --limit 100 --json
   dx snapshots csatComments list --id <snapshot_id> --limit 100 --cursor <next_cursor> --json
   ```

   Continue until `response_metadata.next_cursor` is absent or null.

10. Analyze the combined data. Prioritize:
    - Lowest and highest team scores, especially with meaningful `response_count`.
    - Large benchmark gaps: `vs_org`, `vs_50th`, `vs_75th`, `vs_90th`.
    - Biggest changes from the prior snapshot using `vs_prev`.
    - Snapshot drivers (`item_type: "factor"`) before CSAT items when other score signals are comparable.
    - CSAT and KPI items that indicate tool satisfaction, workflow impact, speed, quality, adoption, or time loss.
    - Workflows where `score` is on the wrong side of `benchmark.p_50` (respecting `lower_is_better`), ordered by distance from the benchmark.
    - Workflows whose `distribution[]` is concentrated in the worst options, even when the score looks acceptable.
    - Pairings between a low driver and the workflows that quantify it (e.g. deep work and interruptions, release process and build or deploy time, code review and review wait time). Use `related_workflows` and `related_drivers` for the pairings when present instead of guessing from names.
    - Hidden workflows, or workflows with low `total_respondents` relative to `total_cohort`, treated cautiously.
    - Repeated themes in driver comments and CSAT comments.
    - Differences between quantitative scores and qualitative comments.
    - Teams or items with low response counts that should be treated cautiously to respect privacy of individuals.

## Output

Return a concise report with these sections when supported by the data:

- `Snapshot`: selected ID and basic timing/count context.
- `Executive summary`: 3-5 bullets with the strongest signals.
- `Score signals`: notable teams/items, scores, response counts, benchmark gaps, and workflow scores versus benchmark.
- `Comment themes`: recurring themes from driver and CSAT comments, grouped by theme.
- `Outliers or cautions`: low response counts, missing data, or contradictory signals.
- `Recommended follow-ups`: specific questions or slices worth investigating next.

For engineering-manager audiences, make follow-ups team-actionable and discussion-ready, including suggested triage status and up to three initiatives when supported. For DevEx or platform audiences, make follow-ups cross-team, ownership-oriented, and tied to CSAT, DXI, driver, KPI, Studies, or PlatformX prioritization.

Keep conclusions grounded in the fetched data. If comments are unavailable, say so and produce a score-only analysis. If scores are unavailable, say so and produce a comment-only analysis.
