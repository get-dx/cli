import { Command, Option } from "commander";

import {
  createExampleText,
  createNoteText,
  getContext,
  wrapAction,
} from "../../commandHelpers.js";
import { CliError, EXIT_CODES } from "../../errors.js";
import { requestWithMessages } from "../../http.js";
import { renderJson, renderRichText } from "../../renderers.js";
import { buildRuntime } from "../../runtime.js";
import type { Runtime } from "../../types.js";
import * as ui from "../../ui.js";
import { isCalendarDate, parseBoolean } from "./update.js";

type PropertyValue = string | boolean | null;

type Attribute = { name: string; value: string };

type CreateUserParams = {
  email: string;
  attributes?: Attribute[];
} & Record<string, PropertyValue | Attribute[] | undefined>;

type CreateUserResponse =
  | {
      ok: true;
      status: "created";
      user: { email: string } & Record<string, unknown>;
    }
  // Microsoft Teams accounts where DX installs the DX app: the user appears once Teams confirms it.
  | { ok: true; status: "pending" };

type Property = {
  key: string;
  label: string;
  valueName: string;
  description: string;
  parse?: (value: string, flag: string) => PropertyValue;
};

const PROPERTIES: Property[] = [
  {
    key: "name",
    label: "Name",
    valueName: "name",
    description:
      "Full name. Required for accounts that use email or a Webex bot. Rejected for other accounts, which take the name from Slack, Microsoft Teams, or Webex",
  },
  {
    key: "start_date",
    label: "Start date",
    valueName: "date",
    description: "Start date as YYYY-MM-DD",
    parse: parseDate,
  },
  {
    key: "timezone",
    label: "Timezone",
    valueName: "timezone",
    description:
      "Timezone such as America/Chicago. Rejected for accounts that use Slack",
  },
  {
    key: "github_username",
    label: "GitHub username",
    valueName: "username",
    description: "GitHub username",
  },
  {
    key: "additional_github_username",
    label: "Additional GitHub username",
    valueName: "username",
    description: "Additional GitHub username",
  },
  {
    key: "gitlab_username",
    label: "GitLab username",
    valueName: "username",
    description: "GitLab username",
  },
  {
    key: "ai_light_adoption_date",
    label: "AI light adoption date",
    valueName: "date",
    description: "Date the user became a light AI adopter as YYYY-MM-DD",
    parse: parseDate,
  },
  {
    key: "ai_moderate_adoption_date",
    label: "AI moderate adoption date",
    valueName: "date",
    description: "Date the user became a moderate AI adopter as YYYY-MM-DD",
    parse: parseDate,
  },
  {
    key: "ai_heavy_adoption_date",
    label: "AI heavy adoption date",
    valueName: "date",
    description: "Date the user became a heavy AI adopter as YYYY-MM-DD",
    parse: parseDate,
  },
  {
    key: "sso_email",
    label: "SSO email",
    valueName: "email",
    description: "Alternate email used to authenticate through SAML SSO",
  },
  {
    key: "protected",
    label: "Protected",
    valueName: "true|false",
    description: "Whether the user's IC metrics are de-identified",
    parse: (value, flag) => parseBoolean(value, flag, false),
  },
  {
    key: "exclude_from_snapshots",
    label: "Exclude from snapshots",
    valueName: "true|false",
    description: "Whether the user is left out of snapshots",
    parse: (value, flag) => parseBoolean(value, flag, false),
  },
  {
    key: "developer",
    label: "Developer",
    valueName: "true|false",
    description: "Whether the user is a developer",
    parse: (value, flag) => parseBoolean(value, flag, false),
  },
  {
    key: "microsoft_object_id",
    label: "Microsoft Object ID",
    valueName: "id",
    description:
      "Microsoft Entra Object ID, for Microsoft Teams accounts where DX installs the DX app",
  },
  {
    key: "microsoft_upn",
    label: "Microsoft UPN",
    valueName: "upn",
    description:
      "Microsoft user principal name, for Microsoft Teams accounts where DX installs the DX app",
  },
];

const ERROR_MESSAGES = {
  "User already exists":
    "A DX user already has that email address. Use `dx users update` to change them.",
};

export function createCommand(): Command {
  const create = new Command()
    .name("create")
    .description("Add a user who isn't in DX yet")
    .argument("<email>", "Email address of the user to add");

  for (const property of PROPERTIES) {
    create.addOption(
      new Option(
        `${flagFor(property)} <${property.valueName}>`,
        property.description,
      ),
    );
  }

  return create
    .option(
      "--attribute <name=value>",
      "Custom attribute to set (repeatable). Value after the first '=' is kept verbatim",
      (value: string, previous: string[]) => [...previous, value],
      [] as string[],
    )
    .addHelpText(
      "afterAll",
      createNoteText([
        "How the user is added depends on the account's messaging integration. Accounts that use email or a Webex bot create the user. Accounts that only have the users you add look the person up in Slack, Microsoft Teams, or Webex by their email.",
        "On Microsoft Teams accounts where DX installs the DX app, the user is pending until Teams confirms the install, and their properties and attributes apply then.",
      ]),
    )
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "Add a user with a start date and GitHub username",
          command:
            'dx users create ada@example.com --name "Ada Lovelace" --start-date 2024-10-07 --github-username ada-lovelace',
        },
        {
          label: "Add a user with custom attributes",
          command:
            'dx users create ada@example.com --name "Ada Lovelace" --attribute Department=Engineering --attribute Location=Remote',
        },
        {
          label:
            "Add a user Microsoft knows by a different name and return JSON",
          command:
            "dx users create ada@example.com --microsoft-upn ada@corp.example.com --json",
        },
      ]),
    )
    .action(
      wrapAction(
        async (
          email: string,
          options: Record<string, string | string[] | undefined>,
          command,
        ) => {
          const params: CreateUserParams = { email };
          for (const property of PROPERTIES) {
            const value = options[attributeNameFor(property)];
            if (typeof value === "string") {
              params[property.key] = property.parse
                ? property.parse(value, flagFor(property))
                : value;
            }
          }
          const attributes = parseAttributes(options.attribute as string[]);
          if (attributes.length > 0) {
            params.attributes = attributes;
          }

          const runtime = await buildRuntime(getContext(command));
          const response = await createUser(runtime, params);

          if (runtime.context.json) {
            renderJson(response);
          } else if (response.status === "pending") {
            renderRichText([
              ui.p(
                `${ui.success(ui.GLYPHS.CHECK)} Installed the DX app in Microsoft Teams for ${ui.code(email)}.`,
              ),
              ui.p(
                "They'll appear in DX once Teams confirms the install, with the properties and attributes you sent.",
              ),
            ]);
          } else {
            const { user } = response;
            const returned = PROPERTIES.filter(
              ({ key }) => user[key] !== undefined && user[key] !== null,
            );
            renderRichText([
              ui.p(
                `${ui.success(ui.GLYPHS.CHECK)} Added user ${ui.code(user.email)}.`,
              ),
              ...(returned.length > 0
                ? [
                    ui.dl(
                      returned.map(({ key, label }) =>
                        ui.dli(label, String(user[key])),
                      ),
                      {
                        termWidth:
                          Math.max(
                            ...returned.map(({ label }) => label.length),
                          ) + 2,
                      },
                    ),
                  ]
                : []),
            ]);
          }
        },
      ),
    );
}

function flagFor(property: Property): string {
  return `--${property.key.replace(/_/g, "-")}`;
}

function attributeNameFor(property: Property): string {
  return new Option(flagFor(property)).attributeName();
}

function parseDate(value: string, flag: string): string {
  if (!isCalendarDate(value)) {
    throw new CliError(
      `${flag} must be a date formatted as YYYY-MM-DD`,
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
  return value;
}

function parseAttributes(pairs: string[]): Attribute[] {
  return pairs.map((pair) => {
    const eqIndex = pair.indexOf("=");
    const name = eqIndex === -1 ? "" : pair.slice(0, eqIndex).trim();
    if (!name) {
      throw new CliError(
        `Invalid --attribute format: "${pair}". Expected name=value.`,
        EXIT_CODES.ARGUMENT_ERROR,
      );
    }
    return { name, value: pair.slice(eqIndex + 1) };
  });
}

async function createUser(
  runtime: Runtime,
  params: CreateUserParams,
): Promise<CreateUserResponse> {
  return requestWithMessages<CreateUserResponse>(
    runtime,
    "/users.create",
    {
      method: "POST",
      body: params,
    },
    ERROR_MESSAGES,
  );
}
