import { Command } from "commander";

import { createCommand } from "./users/create.js";
import { linkableAccountsCommand } from "./users/linkableAccounts.js";
import { linksCommand } from "./users/links.js";
import { listCommand } from "./users/list.js";
import { updateCommand } from "./users/update.js";

export function usersCommand(): Command {
  const users = new Command().name("users").description("Manage DX users");

  users.addCommand(createCommand());
  users.addCommand(linkableAccountsCommand());
  users.addCommand(linksCommand());
  users.addCommand(listCommand());
  users.addCommand(updateCommand());

  return users;
}
