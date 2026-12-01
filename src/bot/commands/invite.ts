import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { buildInviteUrl } from "../../core/invite.service.js";
import { inviteCard } from "../components/cards.js";
import { v2 } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("invite")
  .setDescription("Get the link to add Cryply to another server")
  .addBooleanOption((opt) =>
    opt
      .setName("admin")
      .setDescription(
        "Request manage-server permissions instead of the minimum set",
      ),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const admin = interaction.options.getBoolean("admin") ?? false;
  await interaction.reply(v2(inviteCard(buildInviteUrl(admin))));
}

export default { data, execute } satisfies BotCommand;
