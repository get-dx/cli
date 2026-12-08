import { Command } from "commander";

import {
  createExampleText,
  getContext,
  parsePositiveIntOption,
  wrapAction,
} from "../../commandHelpers.js";
import { request } from "../../http.js";
import { renderJson, renderRichText } from "../../renderers.js";
import { buildRuntime } from "../../runtime.js";
import type { Runtime } from "../../types.js";
import * as ui from "../../ui.js";

type User = {
  id: string;
  name: string;
  email: string | null;
  sso_email: string | null;
  additional_emails: string[];
  github_username: string | null;
  gitlab_username: string | null;
  additional_github_username: string | null;
  attributes: { name: string; value: string }[];
  created_at: string;
  deleted_at: string | null;
  exclude_from_snapshots: boolean;
  developer: boolean | null;
  roles: { name: string }[];
};

type ListUsersParams = {
  all_users?: boolean;
  page?: number;
  page_size?: number;
};

type ListUsersResponse = {
  ok: true;
  users: User[];
  next_page: number | null;
  total: number;
  total_pages: number;
};

export function listCommand(): Command {
  return new Command()
    .name("list")
    .description(
      "List DX users with their profile fields, attributes, and roles",
    )
    .option(
      "--all-users",
      "Return every user in the account. By default, only users with a role, a non-default property, a team, a group, or an owned entity are returned",
    )
    .option("--page <n>", "Page number to return (default is 1)", (value) =>
      parsePositiveIntOption(value, "--page"),
    )
    .option(
      "--page-size <n>",
      "Max users per page (default and maximum is 100)",
      (value) => parsePositiveIntOption(value, "--page-size"),
    )
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "List users",
          command: "dx users list",
        },
        {
          label: "List every user in the account and return JSON",
          command: "dx users list --all-users --json",
        },
        {
          label: "Fetch the next page of results",
          command: "dx users list --page 2",
        },
      ]),
    )
    .action(
      wrapAction(async (options, command) => {
        const runtime = await buildRuntime(getContext(command));
        const response = await listUsers(runtime, {
          all_users: options.allUsers,
          page: options.page,
          page_size: options.pageSize,
        });

        if (runtime.context.json) {
          renderJson(response);
        } else {
          renderUsers(response);
        }
      }),
    );
}

async function listUsers(
  runtime: Runtime,
  params: ListUsersParams,
): Promise<ListUsersResponse> {
  const response = await request<ListUsersResponse>(runtime, "/users.list", {
    method: "GET",
    query: params,
  });
  return response.body;
}

function renderUsers(response: ListUsersResponse): void {
  const blocks: ui.Block[] = [ui.h1("Users")];

  blocks.push(
    ui.p(
      `Displaying ${ui.bold(response.users.length.toString())} of ${ui.bold(response.total.toString())} users.`,
    ),
  );

  if (response.next_page) {
    blocks.push(ui.p(`Next page: ${ui.code(response.next_page.toString())}`));
  }

  for (const user of response.users) {
    blocks.push(ui.h2(`${user.name} (${ui.code(user.id)})`));
    blocks.push(
      ui.dl(
        [
          ui.dli("Email", formatText(user.email)),
          ui.dli("SSO email", formatText(user.sso_email)),
          ui.dli("Additional emails", formatList(user.additional_emails)),
          ui.dli("GitHub username", formatText(user.github_username)),
          ui.dli(
            "Additional GitHub username",
            formatText(user.additional_github_username),
          ),
          ui.dli("GitLab username", formatText(user.gitlab_username)),
          ui.dli("Developer", formatText(user.developer?.toString())),
          ui.dli(
            "Exclude from snapshots",
            user.exclude_from_snapshots.toString(),
          ),
          ui.dli("Created", ui.timestampSummary(user.created_at)),
          ...(user.deleted_at
            ? [ui.dli("Deleted", ui.timestampSummary(user.deleted_at))]
            : []),
        ],
        { termWidth: 28 },
      ),
    );

    blocks.push(
      ...listSection(
        "Attributes",
        user.attributes.map(({ name, value }) => `${ui.bold(name)}: ${value}`),
      ),
      ...listSection(
        "Roles",
        user.roles.map(({ name }) => name),
      ),
    );
  }

  renderRichText(blocks);
}

function listSection(label: string, items: string[]): ui.Block[] {
  if (items.length === 0) {
    return [ui.p(`${label}: ${ui.dim("(None)")}`)];
  }
  return [ui.p(`${label}:`), ui.ul(items.map((item) => ui.li(item)))];
}

function formatText(value: string | null | undefined): string {
  return value ?? ui.dim("(None)");
}

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(", ") : ui.dim("(None)");
}
