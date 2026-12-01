import {
  SlashCommandBuilder,
  version as discordVersion,
  type ChatInputCommandInteraction,
} from "discord.js";
import { prisma } from "../../database/client.js";
import { CHAIN_IDS } from "../../blockchain/chains.js";
import { statsCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import { BRAND } from "../../utils/constants.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("stats")
  .setDescription("Cryply usage and uptime stats");

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const [users, wallets, transactions, tips, deposits, withdrawals] =
    await Promise.all([
      prisma.user.count(),
      prisma.wallet.count(),
      prisma.transaction.count(),
      prisma.transaction.count({ where: { type: "tip" } }),
      prisma.transaction.count({ where: { type: "deposit" } }),
      prisma.transaction.count({ where: { type: "withdraw" } }),
    ]);

  const uptimeSeconds = interaction.client.uptime
    ? Math.floor(interaction.client.uptime / 1000)
    : 0;

  await interaction.editReply(
    v2Edit(
      statsCard({
        title: `${BRAND.name} stats`,
        fields: [
          { label: "Users", value: `**${users.toLocaleString()}**` },
          { label: "Wallets", value: `**${wallets.toLocaleString()}**` },
          {
            label: "Transactions",
            value: `**${transactions.toLocaleString()}**`,
          },
          { label: "Tips", value: `**${tips.toLocaleString()}**` },
          { label: "Deposits", value: `**${deposits.toLocaleString()}**` },
          {
            label: "Withdrawals",
            value: `**${withdrawals.toLocaleString()}**`,
          },
          { label: "Chains", value: `**${CHAIN_IDS.length}**` },
          { label: "Uptime", value: formatUptime(uptimeSeconds) },
          { label: "discord.js", value: `v${discordVersion}` },
        ],
        footer: `${BRAND.name} | live from the database`,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
