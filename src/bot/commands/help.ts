import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { buildHelpView } from "../help-view.js";
import { buildHelpCategories } from "../help-content.js";
import { v2Ephemeral } from "../components/ui.js";
import { isOwner } from "../../utils/owners.js";
import { commands } from "../client.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Browse every Cryply command")
  .addStringOption((opt) =>
    opt
      .setName("command")
      .setDescription("Jump straight to one command")
      .setAutocomplete(true),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const owner = isOwner(interaction.user.id);
  const requested = interaction.options
    .getString("command")
    ?.trim()
    .toLowerCase();

  const view = buildHelpView(owner, "overview", requested || undefined);
  await interaction.reply(v2Ephemeral(view.card, ...view.rows));
}

/** Autocomplete feeds command names straight from the registry. */
async function autocomplete(
  interaction: import("discord.js").AutocompleteInteraction,
): Promise<void> {
  const owner = isOwner(interaction.user.id);
  const focused = interaction.options.getFocused().toLowerCase();

  const names = buildHelpCategories(
    [...commands.values()].map((command) => ({
      name: command.data.name,
      description: (command.data as { description?: string }).description ?? "",
    })),
    owner,
  )
    .flatMap((category) => category.commands)
    .filter((name) => name.includes(focused));

  await interaction.respond(
    [...new Set(names)].slice(0, 25).map((name) => ({ name, value: name })),
  );
}

export default { data, execute, autocomplete } satisfies BotCommand;
