import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import { getNetworkFees } from "../../core/fee.service.js";
import { gasCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("gas")
  .setDescription("Current transfer fees across every supported chain");

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const rows = await getNetworkFees(isTestnet);

  await interaction.editReply(v2Edit(gasCard({ rows, isTestnet })));
}

export default { data, execute } satisfies BotCommand;
