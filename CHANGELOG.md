# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

### Added

- `dx users create`: Add a user who isn't in DX yet, with their properties and custom attributes. On Microsoft Teams accounts where DX installs the DX app, the user is pending until Teams confirms the install.
- `dx users list`: List DX users with their profile fields, attributes, and roles. Pass `--all-users` to return every user in the account.

### Updated

- `dx snapshots driverScores/workflowScores list`: Show each driver's related workflows and each workflow's related drivers.
- the dx-cli skill snapshot guidance to pair drivers with workflows using `related_workflows` and `related_drivers`.

### Fixed

- `dx init`: Keep terminal scrollback intact when the welcome animation clears the screen.

## 0.15.0 - 2026-12-04

### Added

- `dx workflows delete`: Delete a Self-service workflow by identifier.
- `dx workflows update`: Update a Self-service workflow from a YAML or JSON file or stdin, changing only the fields provided.

### Updated

- `dx studio reports` / `dx studio variables`: Document `$group_ids` alongside the other built-in Data Studio variables.
- `dx workflows create/list`: Show approvers and runners in workflow output.

## 0.14.0 - 2026-11-23

### Added

- `dx studio variables create/delete/info/list/update`: Manage custom variables for an account.
- `dx studio reports create/update`: Can configure enabled variables for a report.
- `dx studio reports create/update`: Can create breakdown tables.
- `dx studio reports create/update`: Can add drilldowns.

## 0.13.0 - 2026-11-16

### Added

- `dx snapshots allocationPercentages/csatScores/driverScores/dxiScores/impactScores list`: List filtered snapshot scores with the same filters as `workflowScores`.

## 0.12.0 - 2026-11-13

### Added

- `dx snapshots settings`: Read survey settings, create/update custom items, replace selections, and order CSAT items.

### Updated

- `dx users update`: Support the `--timezone` option to set or clear a user's timezone.
- `dx snapshots workflowScores list`: Fix the API endpoint path (`snapshots.workflowScores`, not `snapshots.workflowScores.list`), explain hidden and empty results, and drop the web link, whose filter params don't match the web app.

## 0.11.0 - 2026-11-06

### Added

- `dx scorecards create/update`: Support the `default_display_entity_type_identifier` and `default_display_grouping` fields to set a scorecard's default view, and include them in scorecard output.

### Updated

- `dx catalog relations info/list`: Show each relation's `public_id` in the output.
- `dx users update`: Update a user's start date, GitHub, GitLab and SSO identities, AI adoption dates, additional emails, and the protected, exclude-from-snapshots and developer flags.

## 0.10.0 - 2026-11-05

### Added

- `dx catalog relations create/delete/info/list/update`: Manage relation definitions between entity types in the Software Catalog.
- `dx catalog relationEdges add/bulkUpsert/initBulkUpsert/list/remove`: Manage relation edges between entities in the Software Catalog.
- `dx reports create/update`: Added support for managing sections and tile sizes in a report.
- `dx snapshots workflowScores list`: Add support for listing the workflow scores for a snapshot.
- `dx workflows create`: Support the `timeout` field (event-driven workflows only), and show it in workflow output.

### Updated

- the dx-cli skill Data Cloud query guidance to use the live schema reference, including per-table Markdown with foreign-key and polymorphic relationship metadata.
- the dx-cli skill snapshot guidance to explain using filters with the `workflowScores` command.

## 0.9.0 - 2026-10-19

### Added

- `dx doctor`: Diagnose problems with your CLI instance's installation, configuration, networking, and authentication in a shareable report.
- `dx snapshots snapshotTeams list`: Add support for listing the teams in a snapshot, including Snapshot Team IDs for `snapshot_team_ids` score filters.
- `dx attributeGroups list` to fetch snapshot attribute groups and attribute IDs, with human-readable and `--json` output.

### Updated

- the dx-cli skill snapshot guidance to explain using attribute value IDs with the `attribute_ids` snapshot filter.

### Fixed

- `dx auth login`: Recognize `DX_WEB_BASE_URL=https://app.getdx.com` (with a scheme or trailing slash) as the cloud deployment instead of requiring `DX_API_BASE_URL`.

## 0.8.0 - 2026-10-15

### Added

- `dx workflows create`: Add support for creating Self-service workflows from a YAML or JSON file or stdin.
- `dx workflows init`: Add support for writing a blank workflow YAML template.

### Updated

- `dx scorecards create`, `dx scorecards update`, `dx studio reports create`, `dx studio reports update`, `dx catalog entityTypes create`, `dx catalog entityTypes update`: Clarify in the help text that `--from-file` and `--from-stdin` accept JSON as well as YAML.

## 0.7.0 - 2026-10-05

### Added

- `dx users linkableAccounts list`: Add support for searching the accounts DX has imported from a source.
- `dx users links list`, `dx users links create`, `dx users links delete`, `dx users links set`: Add support for listing and managing the accounts linked to a DX user.
- `dx users linkableAccounts list`, `dx users links`: Show a readable message for known API error codes.

## 0.6.2 - 2026-08-13

### Updated

- Improvements to error reporting including for fetch failures.

## 0.6.1 - 2026-07-28

### Updated

- Made improvements to prevent creation of corrupted config files and gracefully handle the re-creation of corrupted config files.

### Fixed

- Write the viewer_emails/editor_emails values when initializing studio reports so the values can be carried over/edited from current state on updates.

## 0.6.0 - 2026-07-21

### Added

- Add `--agent-model` and `DX_AGENT_MODEL` support. When set, the CLI sends the model name as the `X-DX-Agent-Model` header alongside existing agent provenance headers.

### Fixed

- `dx -v` now prints the CLI version, matching the documented lowercase version flag. Version checks are also skipped for help/version output and global-option-only invocations, preventing update prompts from interfering with those commands.

### Updated

- Updated the skill, the `dx reports create/update` help text, and the blank report template created on `dx reports init`, to include the relevant context about variable usage.

## 0.5.5 - 2026-07-13

### Updated

- The `dx-cli` skill now knows to answer general DX product questions — concepts, setup/admin procedures, connector configuration, and troubleshooting — by fetching DX's own documentation (`docs.getdx.com/llms.txt` for the page index, then each page's `.md` URL). Questions about the user's own data still go through the `dx` CLI commands.

### Removed

- Removed the temporary `baseUrl` → `apiBaseUrl`/`webBaseUrl` config migration. Users of managed DX deployments still on a pre-0.3.0 config should refer to the breaking changes in version `0.3.0` for re-authentication instructions.

## 0.5.4 - 2026-07-09

### Fixed

- `dx studio reports init --id`: The scaffolded YAML now includes each tile's `id`, so `dx studio reports update` preserves existing tiles (including their sizing) instead of re-creating them. `dx studio reports create` continues to strip tile IDs, since a new report always gets fresh tiles.

## 0.5.3 - 2026-06-26

### Updated

Augment `dx studio reports` commands to return owner field where relevant.

## 0.5.2 - 2026-06-17

### Added

- `catalog entities create/update/upsert`: The `--alias` flag now supports a long form — `type=<alias_type>,identifier=<id>[,instance_identifier=<instance_id>]` — for setting aliases that include an instance identifier (e.g. a specific GitHub Enterprise Server deployment). The existing short form `key=value` continues to work unchanged.

## 0.5.1 - 2026-06-10

### Added

- New `dx auth whoami` command. Command is mentioned in the skill file as well.

## 0.5.0 - 2026-06-08

### Added

- Add support for checking the current CLI version and (in interactive sessions) prompting the user to upgrade. Current version responses are cached for 24 hours and saved into the CLI's config file, along with upgrade prompt selections (e.g. "skip version x.y.z" or "snooze until timestamp"). Set `DX_DISABLE_VERSION_CHECK="true"` to disable automatic version checking.

## 0.4.0 - 2026-06-05

### Added

New commands and a skill to support agentic studio report creation.

- New Studio report creation skill
- New `dx studio reports update` command.
- New `dx studio reports create` command.
- New `dx studio reports init` command.
- New `dx studio reports info <id>` command.
- New `dx studio reports list` command.

## 0.3.8 - 2026-05-26

### Updated

- `dx catalog entities scorecards` can now be run with new optional arguments `--check-ids` and `--only-failing`.

### Added

- New skill on "Reviewing & Resolving Failing Checks" with a step-by-step guide for triaging and resolving failing scorecard checks on a catalog entity.

## 0.3.7 - 2026-05-19

### Added

- `dx catalog entities create/update/upsert`: Add support for assigning owner users by email with `--owner-user-emails`.

## 0.3.6 - 2026-05-14

### Added

- Add support for secret storage on Windows using [cross-keychain](https://github.com/magarcia/cross-keychain).

## 0.3.5 - 2026-05-08

### Fixed

- Fix `dx init` by publishing the `assets` directory to NPM

## 0.3.4 - 2026-05-07

### Added

- `dx workflowRuns trigger`: Add support for triggering a workflow run.
- `dx workflowRuns info`: Add support for getting info about the current state of a workflow run.
- `dx workflowRuns addLink`: Add support for adding a clickable link to an event-driven workflow run.
- `dx workflowRuns changeStatus`: Add support for changing the status of an event-driven workflow run to either succeeded or failed.
- `dx workflowRuns postMessage`: Add support for posting a message to an event-driven workflow run.

## 0.3.3 - 2026-05-06

### Changed

- Replace the boring green welcome banner in `dx init` with an awesome welcome animation! Set `DX_DISABLE_WELCOME_ANIMATION="true"` to disable.
- Use the `lookup` param instead of `identifier` when setting aliases so fuzzy matches work. i.e. `dx catalog entities create ai --alias github_repo=get-dx/ai` instead of `dx catalog entities create ai --alias github_repo=1234`

## 0.3.2 - 2026-05-05

### Fixed

- Fix the `dx auth login` and `dx init` commands so the process exits promptly after a completed browser login.
- Improved error messages and docs for headless systems without secret stores.

## 0.3.1 - 2026-05-01

### Added

- `dx snapshots csatComments list`: Add support for listing CSAT comments for a snapshot.
- `dx snapshots info --id`: Add support for retrieving results for a single snapshot.
- `dx snapshots list`: Add support for listing DX snapshots.
- `dx snapshots driverComments list`: Add support for listing driver comments for a snapshot.

New Skill! A new snapshot-analysis skill is available.

## 0.3.0 - 2026-05-01

### Changed

- Now persisting and loading configuration for two base URLs instead of one: `DX_API_BASE_URL` and `DX_WEB_BASE_URL`. This enables support for web links and fixes edge cases around logging in to managed deployments. Users of previous versions will need to log out and reauthenticate in order to update their configuration files. See the readme for more details.
  - BREAKING for users of managed DX deployments on custom domains: these users will need to logout and log back in so the web base URL can be saved. Users that log into DX through `app.getdx.com` or `customer-name.getdx.io` are not affected.
  - BREAKING: dropped the ambiguous `--host` flag for the `init` command, since _two_ hosts are now required. Use the env vars above for dedicated and managed deployments.

### Added

- Add web links for entities, entity types, and scorecards.

## 0.2.1 - 2026-04-29

### Added

- `dx workflows list`: Add support for listing Self-service workflow definitions.
- `dx catalog entities create/update/upsert`: These commands now support a `--alias` flag to set aliases for an entity.

## 0.2.0 - 2026-04-27

### Added

- Added ability to log in via browser from both the `dx init` and `dx auth login` commands

## 0.1.7 - 2026-04-24

### Added

- `dx teams info`: Add support for retrieving details for an individual team.

### Improved

- `dx init`: Initialization no longer prompts all users to to provide hostname when majority have a default app.getdx.com.

## 0.1.6 - 2026-04-24

### Added

- `dx teams findByMembers`: Add support for finding a team by member email addresses.

## 0.1.5 - 2026-04-23

### Added

- `dx teams list`: Add support for listing DX teams.

## 0.1.4 - 2026-04-21

### Added

- `dx studio query`: Add support for variables through the repeatable `--variable key=value` flag
- Expand supported Node.js versions to include the current LTS majors and run CI verification on Node 20, 22, and 24.

### Fixed

- Remove false positive "skill installed" message if the agent skill was cancelled.
- Clean up skill file instructions for if the user is not authenticated.
- Fix missing subcommand help output (e.g. running `dx catalog`)

## 0.1.3 - 2026-04-20

### Added

- `dx init` command

## 0.1.2 - 2026-04-17

Fix the repo associations in package.json so publishing works.

## 0.1.1 - 2026-04-17

Initial entry in `CHANGELOG.md`.

Releasing the DX CLI!
