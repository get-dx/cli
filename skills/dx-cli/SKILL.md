---
name: dx-cli
description: Interact with the DX (getdx.com) APIs to get and manage information about the Software Catalog, manage Scorecards to track system health, analyze Snapshot survey results, and perform data analysis on Engineering productivity. Also answers questions about DX itself — product concepts, setup/admin procedures (SSO, connectors, backfills), and troubleshooting — by fetching DX's own documentation.
user-invocable: false
compatibility: Requires access to the internet
allowed-tools: Bash(dx:*)
---

# DX CLI

Use the `dx` CLI to manage your organization's Software Catalog, Scorecards, and Engineering data from the command line. All commands communicate with the DX web API and require authentication.

## Getting Help

Run `dx --help` to see all top-level commands. Run `dx <subcommand> --help` to see usage for any command:

```
dx --help
dx attributeGroups --help
dx auth --help
dx catalog --help
dx catalog entities --help
dx catalog entityTypes --help
dx scorecards --help
dx studio --help
dx users --help
```

All commands accept `--json` to return machine-readable JSON instead of human-readable output.

## Authentication

Before using a `dx` subcommand for the first time, verify that you are authenticated:

```
dx auth status
```

If this returns an error or shows that you are not logged in, stop and ask the user to login interactively with `dx init`, or non-interactively with `dx auth login`.

If you need information about the currently authenticated user and their team to include in a query, run:

```
dx auth whoami
```

This calls the `/auth.whoami` endpoint and displays the account name, token type, and (for personal access tokens) the user's name, email, and team with its lead and contributors. Organization tokens return `null` for `user` and `team`.

## Answering DX Product Questions

Use this for any question about DX itself rather than the user's own data: product concepts ("what's the difference between a Scorecard and an Initiative?"), setup/admin procedures ("how do I set up Okta SSO?", "how do I backfill GitHub history?"), connector configuration ("how do I connect GitHub?"), or troubleshooting/FAQ ("why doesn't DX support X?"). Do not use it for questions about the user's own data (their entities, checks, scores, tasks) — use the `dx` CLI commands in this skill for those instead.

1. Fetch `https://docs.getdx.com/llms.txt` for the index of documentation pages and their Markdown URLs.
2. Fetch the relevant page's `.md` URL directly, not the HTML page, e.g. `https://docs.getdx.com/onboarding/github-backfill.md`.
3. Answer from the fetched Markdown, not from memory. If the page contains a numbered or sequential procedure, follow those steps in the given order — don't skip ahead, reorder, or paraphrase a step away, whether you're relaying them to the user or executing them yourself.

## Data Cloud Schema Reference

When writing or running Data Cloud SQL with `dx studio query`, consult the [Data Cloud Schema Reference](https://docs.getdx.com/schema/) instead of guessing table or column names. The index lists the tables Data Cloud can provide, grouped by source. Open the relevant table pages to confirm columns and types, primary and foreign keys, and join paths, including polymorphic relationships, before constructing or correcting a query.

Every table page is also available as Markdown at `https://docs.getdx.com/schema/{table_name}.md`; fetch this version directly when an agent-readable schema is useful. For example, [pull_requests.md](https://docs.getdx.com/schema/pull_requests.md) includes a `References` column that links ordinary foreign keys to their target tables and maps polymorphic relationships to different target tables based on the source value.

## Glossary

### Software Catalog terms

**Entity** — A record in the Software Catalog representing a service, team, library, or any other thing tracked by your organization. Each entity has an `identifier` (a unique slug), a `type`, optional `name`, `description`, `owner_teams`, `owner_users`, and a map of typed `properties`.

**Entity Type** — The schema for a category of entities (e.g. `service`, `library`). An entity type defines which `properties` and `aliases` entities of that type carry.

**Property** — A typed field defined on an entity type. Properties have identifiers and types such as `text`, `number`, `boolean`, `select`, `multi_select`, `url`, `date`, `user`, `list`, `json`, and others. When setting properties with `--property`, use `key=value` syntax; for `multi_select` and `list` types, values are comma-separated.

**Alias** — An alternative identifier that maps external system references (e.g. a GitHub repo slug) to an entity.

### Scorecards terms

**Scorecard** — A health-tracking framework that evaluates entities against a set of checks. Scorecards are either `LEVEL`-based (entities are ranked across named levels like Bronze/Silver/Gold) or `POINTS`-based (entities accumulate points from checks). To see how a specific entity is currently performing across all scorecards, use `dx catalog entities scorecards <identifier>`.

**Check** — A single SQL-based rule inside a scorecard. The SQL query returns a `status` column (`PASS`, `WARN`, or `FAIL`) for each entity.

**Initiative** — A time-boxed project that groups failing scorecard checks into actionable tasks for teams. Tasks for a given entity can be fetched with `dx catalog entities tasks <identifier>`.

**Exemption** — A time-bound approved pass on a failing check for a specific entity. A check result with a non-null `exemption_expires_at` is exempted: it may still be failing, but is not counted against the entity until the exemption expires.

### Snapshot terms

**Attribute group** — A user attribute used to segment snapshot reporting, such as location, tenure band, or coding activity level. Groups are either DX managed (maintained by DX, such as tenure band and coding activity level), admin managed (imported from the users CSV), or self-reported (custom questions answered during a snapshot). Use `dx attributeGroups list` to retrieve attribute group IDs and the attribute value IDs nested inside them. `position` is display order only, and most attribute groups have none; attribute groups and values without a position sort last. Hidden and privileged attribute groups are flagged in the output.

**Attribute value** — A selectable value within an attribute group, such as "5+ years" within tenure band. Attribute value IDs feed the `attribute_ids` filter when querying snapshot scores by attribute.

### Data Studio terms

**Report** — A saved collection of tiles (see `dx studio reports`), organized on a dedicated page for dashboards and sharing.

**Tile** — A single saved query and chart configuration within a report. Each tile's SQL can reference report variables.

**Variable** — A named, `$`-prefixed placeholder (e.g. `$team_ids`) that a report's tile SQL can reference for interactive filtering. **Built-in variables** (`$service_ids`, `$team_ids`, `$tag_ids`, `$user_ids`, `$repo_ids`, `$start_date`, `$end_date`) are provided out of the box and just need to be toggled on. **Custom variables** are account-defined dropdown filters backed by a SQL query that returns `value` and `label` columns. Custom variables for an account can be managed through `dx studio variables` — enabling/disabling built-in and available custom variables on a report may be done via `dx studio reports create`/`update` allowing any tile's SQL to reference them.

## Bulk Catalog Entity Writes

Avoid one-command-at-a-time loops in chat for `dx catalog entities create`, `update`, `upsert`, and `delete` when the user requests changes across multiple entities.

- For small requests (for example, one or two entities), direct CLI calls are fine.
- For larger requests (typically 5+ entities), create and run a script that reads structured input and performs the loop outside the chat context.
- Prefer `dx catalog entities upsert` for idempotent bulk syncs when appropriate.
- For bulk deletes, confirm intent before execution.
- Always return a concise execution summary: total requested, succeeded, failed, and failed identifiers with error messages.

## Reference Docs

- [Catalog management](./references/catalog-management.md) — Entities and entity types: listing, inspecting, creating, updating, and deleting.
- [Report creation](./references/report-creation.md) — Studio reports: initializing YAML, creating reports, and updating existing reports.
- [Variables management](./references/variables-management.md) — Studio variables: initializing YAML, creating and updating custom variables.
- [Scorecards management](./references/scorecards-management.md) — Scorecards and checks: listing, inspecting, creating, updating, and deleting via YAML.
- [Failing checks](./references/failing-checks.md) — Review and resolve an entity's failing scorecard checks: triage, diagnosis, fixes, and re-evaluation.
- [Snapshot analysis](./references/snapshot-analysis.md) — Analyze snapshot scores, teams, driver, CSAT, impact, workflow, DXI and allocation scores, driver comments, and CSAT comments.
- [Snapshot settings](./references/snapshot-settings.md) — Read and manage snapshot survey settings (requires `snapshots:admin`).

## Snapshot teams

Use `dx snapshots snapshotTeams list --id <snapshot_id>` to list the teams captured in a snapshot.

- `id` is the Snapshot Team ID. It is only valid within that snapshot and is what DX score endpoints expect in the `snapshot_team_ids` filter.
- `team_id` is the stable DX team ID. It can be used with `dx teams info --team-id <team_id>` to inspect the current DX team record.
- Use `--json` to return the raw API response unchanged.

## Snapshot scores

Six commands return filtered scores for one snapshot. Each takes `--id <snapshot_id>` plus comma-separated `--team-ids`, `--snapshot-team-ids`, `--group-ids`, `--branch-ids`, and `--attribute-ids` filters, and returns `{ filters, results }`.

- `dx snapshots driverScores list` — driver scores with benchmarks and a response-count distribution (3-point or 5-point scale).
- `dx snapshots csatScores list` — CSAT item scores (percent satisfied) with a response-count distribution. No benchmark.
- `dx snapshots impactScores list` — impact scores with benchmarks, `scoring_method`, `lower_is_better`, and a labeled distribution.
- `dx snapshots workflowScores list` — workflow scores (e.g. build time, review wait time) in each workflow's `unit` with benchmarks and distributions.
- `dx snapshots dxiScores list` — one DXI score per driver scale with the contributing drivers and their benchmarks. `--branch-ids` must include the main branch.
- `dx snapshots allocationPercentages list` — allocation question items with percentages, `total_respondents`, and `na_count`.

Results with `hidden: true` have too few responses to meet the account's minimum reporting threshold; their `score` and distribution are `null`. A visible result with a `null` score had respondents but no scored answers (for example, every CSAT answer was N/A). Find IDs for the filters with `dx snapshots list`, `dx snapshots snapshotTeams list --id <snapshot_id>`, `dx teams list`, `dx attributeGroups list`, and `dx snapshots settings branches list`. Use `--json` to return the raw API response unchanged.
