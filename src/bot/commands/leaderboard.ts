import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import { getLeaderboard } from "../../core/leaderboard.service.js";
import { leaderboardCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("leaderboard")
  .setDescription("See the top tippers")
  .addIntegerOption((opt) =>
    opt
      .setName("limit")
      .setDescription("How many to show (default 10)")
      .setMinValue(1)
      .setMaxValue(25),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const limit = interaction.options.getInteger("limit") || 10;

  const entries = await getLeaderboard(isTestnet, limit);

  const lines = entries.map(
    (entry) =>
      `**#${entry.rank}** <@${entry.discordId}> | **${entry.totalTips}** tips sent`,
  );

  await interaction.editReply(
    v2Edit(
      leaderboardCard({
        lines,
        subtitle: "sorted by tips sent",
        isTestnet,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
