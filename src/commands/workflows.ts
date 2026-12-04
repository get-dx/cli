import fs from "fs";

import { Command } from "commander";
import { parse as parseYaml } from "yaml";

import {
  createExampleText,
  getContext,
  wrapAction,
} from "../commandHelpers.js";
import { CliError, EXIT_CODES } from "../errors.js";
import { request } from "../http.js";
import { renderJson, renderRichText } from "../renderers.js";
import { buildRuntime } from "../runtime.js";
import type { Runtime } from "../types.js";
import * as ui from "../ui.js";
import {
  renderWorkflowCreated,
  renderWorkflowList,
  renderWorkflowUpdated,
} from "./workflowsRendering.js";

const WORKFLOW_BLANK_TEMPLATE_YAML = fs.readFileSync(
  new URL("./workflow-blank-template.yaml", import.meta.url),
  "utf8",
);

const WORKFLOW_SCOPES = ["GLOBAL", "ENTITY"] as const;

export function workflowsCommand(): Command {
  const workflows = new Command()
    .name("workflows")
    .description("Manage Self-service workflow definitions");

  workflows
    .command("create")
    .description(
      "Create a Self-service workflow from a YAML or JSON file or stdin. The `init` command can be used to generate a starting template.",
    )
    .option(
      "--from-file <path>",
      "Read a YAML or JSON file and create a workflow from its contents",
    )
    .option(
      "--from-stdin",
      "Read YAML or JSON from stdin and create a workflow from its contents",
    )
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "Create a workflow from a file",
          command: "dx workflows create --from-file workflow.yaml",
        },
        {
          label: "Create a workflow from stdin",
          command: "cat workflow.json | dx workflows create --from-stdin",
        },
        {
          label: "Same request with JSON output",
          command: "dx --json workflows create --from-file workflow.yaml",
        },
      ]),
    )
    .action(
      wrapAction(async (options, command) => {
        assertSingleInputMode(options);

        const runtime = await buildRuntime(getContext(command));
        const payload = await readPayload(options);

        const response = await createWorkflow(runtime, payload);

        if (runtime.context.json) {
          renderJson(response);
        } else {
          renderWorkflowCreated(response.workflow);
        }
      }),
    );

  workflows
    .command("delete")
    .description(
      "Delete a Self-service workflow, along with its parameters, approvers, runners, and past runs. This cannot be undone.",
    )
    .argument("<identifier>", "The identifier of the workflow to delete")
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "Delete a workflow",
          command: "dx workflows delete provision-single-tenant-instance",
        },
        {
          label: "Delete a workflow and return JSON",
          command:
            "dx --json workflows delete provision-single-tenant-instance",
        },
      ]),
    )
    .action(
      wrapAction(async (identifier, _options, command) => {
        const runtime = await buildRuntime(getContext(command));
        const response = await deleteWorkflow(runtime, identifier);

        if (runtime.context.json) {
          renderJson(response);
        } else {
          renderRichText([
            ui.p(
              `${ui.success(ui.GLYPHS.CHECK)} Workflow ${ui.code(identifier)} deleted`,
            ),
          ]);
        }
      }),
    );

  workflows
    .command("init")
    .description("Write a blank Self-service workflow YAML template to a file")
    .argument("<path>", "File path to write the YAML to")
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "Write a blank workflow template",
          command: "dx workflows init ./my-workflow.yaml",
        },
      ]),
    )
    .action(
      wrapAction(async (path, _options, command) => {
        const runtime = await buildRuntime(getContext(command));

        fs.writeFileSync(path, WORKFLOW_BLANK_TEMPLATE_YAML, "utf8");

        if (runtime.context.json) {
          renderJson({ ok: true, path });
        } else {
          renderRichText([
            ui.p(
              `${ui.success(ui.GLYPHS.CHECK)} Blank template written to ${ui.code(path)}.`,
            ),
            ui.p(
              `Edit the file, then run: ${ui.code(`dx workflows create --from-file ${path}`)}`,
            ),
          ]);
        }
      }),
    );

  workflows
    .command("list")
    .description("List Self-service workflows for the account")
    .option(
      "--scope <scope>",
      "Filter by workflow scope: GLOBAL or ENTITY (omit for both)",
    )
    .option(
      "--entity-identifier <id>",
      "Catalog entity identifier; must be used with --scope ENTITY",
    )
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "List workflows the token can trigger",
          command: "dx workflows list",
        },
        {
          label: "Entity-scoped workflows for a catalog entity",
          command:
            "dx workflows list --scope ENTITY --entity-identifier acme-app",
        },
        {
          label: "Same request as JSON",
          command:
            "dx --json workflows list --scope ENTITY --entity-identifier acme-app",
        },
      ]),
    )
    .action(
      wrapAction(async (options, command) => {
        const scope = parseOptionalScope(options.scope);
        const entityIdentifier = parseOptionalTrimmed(options.entityIdentifier);

        if (entityIdentifier && scope !== "ENTITY") {
          throw new CliError(
            "--entity-identifier requires --scope ENTITY",
            EXIT_CODES.ARGUMENT_ERROR,
          );
        }

        const runtime = await buildRuntime(getContext(command));
        const response = await listWorkflows(runtime, {
          scope,
          entity_identifier: entityIdentifier,
        });

        if (runtime.context.json) {
          renderJson(response);
        } else {
          renderWorkflowList(response.workflows);
        }
      }),
    );

  workflows
    .command("update")
    .description(
      "Update a Self-service workflow from a YAML or JSON file or stdin. Only the fields present in the content are changed; anything left out keeps its current value.",
    )
    .argument("<identifier>", "The identifier of the workflow to update")
    .option(
      "--from-file <path>",
      "Read a YAML or JSON file and update the workflow with its contents",
    )
    .option(
      "--from-stdin",
      "Read YAML or JSON from stdin and update the workflow with its contents",
    )
    .addHelpText(
      "afterAll",
      createExampleText([
        {
          label: "Update a workflow from a file",
          command:
            "dx workflows update provision-single-tenant-instance --from-file changes.yaml",
        },
        {
          label: "Update a single field from stdin",
          command:
            "echo 'name: Provision Instance' | dx workflows update provision-single-tenant-instance --from-stdin",
        },
        {
          label: "Same request with JSON output",
          command:
            "dx --json workflows update provision-single-tenant-instance --from-file changes.yaml",
        },
      ]),
    )
    .action(
      wrapAction(async (identifier, options, command) => {
        assertSingleInputMode(options);

        const runtime = await buildRuntime(getContext(command));
        const payload = await readPayload(options);

        const response = await updateWorkflow(runtime, identifier, payload);

        if (runtime.context.json) {
          renderJson(response);
        } else {
          renderWorkflowUpdated(response.workflow);
        }
      }),
    );

  return workflows;
}

function assertSingleInputMode(options: {
  fromFile?: unknown;
  fromStdin?: unknown;
}): void {
  const modeCount = [options.fromFile, options.fromStdin].filter(
    Boolean,
  ).length;
  if (modeCount === 0) {
    throw new CliError(
      "One of --from-file or --from-stdin is required",
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
  if (modeCount > 1) {
    throw new CliError(
      "--from-file and --from-stdin are mutually exclusive",
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
}

async function readPayload(options: {
  fromFile?: unknown;
}): Promise<Record<string, unknown>> {
  const raw = options.fromFile
    ? readYamlFile(options.fromFile as string)
    : await readYamlStdin();
  return parsePayloadObject(raw);
}

function readYamlFile(filePath: string): unknown {
  let content: string;
  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    throw new CliError(
      `Could not read file "${filePath}": ${(err as Error).message}`,
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
  return parseYamlContent(content, `file "${filePath}"`);
}

async function readYamlStdin(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
    process.stdin.on("end", () => {
      try {
        resolve(
          parseYamlContent(Buffer.concat(chunks).toString("utf8"), "stdin"),
        );
      } catch (err) {
        reject(err);
      }
    });
    process.stdin.on("error", (err) =>
      reject(
        new CliError(
          `Failed to read from stdin: ${err.message}`,
          EXIT_CODES.ARGUMENT_ERROR,
        ),
      ),
    );
  });
}

function parseYamlContent(content: string, source: string): unknown {
  try {
    return parseYaml(content);
  } catch (err) {
    throw new CliError(
      `Failed to parse YAML or JSON from ${source}: ${(err as Error).message}`,
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
}

function parsePayloadObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new CliError(
      "Content must be a YAML or JSON object",
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
  return raw as Record<string, unknown>;
}

function parseOptionalTrimmed(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const t = value.trim();
  return t.length > 0 ? t : undefined;
}

function parseOptionalScope(value: unknown): string | undefined {
  const raw = parseOptionalTrimmed(value);
  if (raw === undefined) {
    return undefined;
  }
  if (!WORKFLOW_SCOPES.includes(raw as (typeof WORKFLOW_SCOPES)[number])) {
    throw new CliError(
      `--scope must be one of: ${WORKFLOW_SCOPES.join(", ")}`,
      EXIT_CODES.ARGUMENT_ERROR,
    );
  }
  return raw;
}

// --- Types ---

type WorkflowParameterType =
  | "STRING"
  | "INTEGER"
  | "FLOAT"
  | "BOOLEAN"
  | "SELECT"
  | "USER"
  | "TEAM"
  | "EMAIL"
  | "COMPUTED";

export type WorkflowParameter = {
  identifier: string;
  name: string;
  description: string | null;
  default_value: unknown;
  is_required: boolean;
  type: WorkflowParameterType;
  definition: null | { options: string[] };
};

export type WorkflowTimeout =
  | "ONE_HOUR"
  | "SIX_HOURS"
  | "TWELVE_HOURS"
  | "ONE_DAY"
  | "THREE_DAYS"
  | "SEVEN_DAYS"
  | "FOURTEEN_DAYS"
  | "THIRTY_DAYS";

export type WorkflowApprover = {
  id: number;
  name: string;
};

export type WorkflowRunner =
  | { user_id: number; user: { id: number; name: string } }
  | {
      squad_id: number;
      squad_linkage_id: number | null;
      squad: { id: number; name: string };
    };

export type WorkflowSummary = {
  identifier: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  scope: "ENTITY" | "GLOBAL";
  entity_filter_type: "ENTITY_TYPES" | "SQL";
  entity_filter_sql: string | null;
  entity_filter_type_identifiers: string[] | null;
  execution_type: "SIMPLE" | "EVENT_DRIVEN";
  trigger_type: "ANY" | "APPROVAL" | "RUNNERS" | "ENTITY";
  timeout?: WorkflowTimeout | null;
  /** Users who approve runs; empty unless trigger_type is APPROVAL. */
  approvers: WorkflowApprover[];
  /** Users and teams allowed to run; empty unless trigger_type is RUNNERS. */
  runners: WorkflowRunner[];
  parameters: WorkflowParameter[];
};

type ListWorkflowsParams = {
  scope?: string;
  entity_identifier?: string;
};

type ListWorkflowsResponse = {
  ok: true;
  workflows: WorkflowSummary[];
};

type CreateWorkflowResponse = {
  ok: true;
  workflow: WorkflowSummary;
};

type DeleteWorkflowResponse = {
  ok: true;
};

type UpdateWorkflowResponse = {
  ok: true;
  workflow: WorkflowSummary;
};

// --- API ---

export async function createWorkflow(
  runtime: Runtime,
  payload: Record<string, unknown>,
): Promise<CreateWorkflowResponse> {
  const response = await request<CreateWorkflowResponse>(
    runtime,
    "/workflows.create",
    { method: "POST", body: payload },
  );

  return response.body;
}

export async function deleteWorkflow(
  runtime: Runtime,
  identifier: string,
): Promise<DeleteWorkflowResponse> {
  const response = await request<DeleteWorkflowResponse>(
    runtime,
    "/workflows.delete",
    { method: "POST", body: { identifier } },
  );

  return response.body;
}

export async function listWorkflows(
  runtime: Runtime,
  params: ListWorkflowsParams,
): Promise<ListWorkflowsResponse> {
  const query: Record<string, string | undefined> = {};
  if (params.scope !== undefined) query.scope = params.scope;
  if (params.entity_identifier !== undefined) {
    query.entity_identifier = params.entity_identifier;
  }

  const response = await request<ListWorkflowsResponse>(
    runtime,
    "/workflows.list",
    {
      method: "GET",
      query,
    },
  );

  return response.body;
}

export async function updateWorkflow(
  runtime: Runtime,
  identifier: string,
  changes: Record<string, unknown>,
): Promise<UpdateWorkflowResponse> {
  const response = await request<UpdateWorkflowResponse>(
    runtime,
    "/workflows.update",
    {
      method: "POST",
      // `identifier` in the changes renames the workflow; the workflow to
      // update is always the one named on the command line.
      body: { ...changes, workflow_identifier: identifier },
    },
  );

  return response.body;
}
