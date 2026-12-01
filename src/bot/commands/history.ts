import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import * as txRepo from "../../database/repositories/transaction.repo.js";
import { getChain } from "../../blockchain/chains.js";
import { historyCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import { LIMITS } from "../../utils/constants.js";
import { formatTokenAmount, timeAgo } from "../../utils/format.js";
import type { BotCommand } from "../client.js";

const TYPE_LABELS: Record<string, string> = {
  tip: "Tip",
  rain: "Rain",
  airdrop: "Airdrop",
  deposit: "Deposit",
  withdraw: "Withdrawal",
};

const data = new SlashCommandBuilder()
  .setName("history")
  .setDescription("View your transaction history")
  .addStringOption((opt) =>
    opt
      .setName("type")
      .setDescription("Filter by transaction type")
      .addChoices(
        { name: "Tips", value: "tip" },
        { name: "Rain", value: "rain" },
        { name: "Airdrops", value: "airdrop" },
        { name: "Deposits", value: "deposit" },
        { name: "Withdrawals", value: "withdraw" },
      ),
  )
  .addIntegerOption((opt) =>
    opt.setName("page").setDescription("Page number").setMinValue(1),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const type = interaction.options.getString("type") || undefined;
  const page = interaction.options.getInteger("page") || 1;
  const user = await userRepo.findOrCreateUser(interaction.user.id);

  const offset = (page - 1) * LIMITS.maxHistoryPerPage;
  const transactions = await txRepo.getUserTransactions(user.id, {
    type,
    isTestnet,
    limit: LIMITS.maxHistoryPerPage,
    offset,
  });

  const lines = transactions.map(
    (tx: {
      type: string;
      chain: string;
      senderId: string | null;
      amount: string;
      tokenSymbol: string;
      createdAt: Date;
    }) => {
      const chain = getChain(tx.chain);
      const isSender = tx.senderId === user.id;
      const direction = isSender ? "sent" : "received";
      const label = TYPE_LABELS[tx.type] ?? tx.type;

      return (
        `**${label}** | ${direction} ` +
        `**${formatTokenAmount(tx.amount, chain.nativeDecimals)} ${tx.tokenSymbol}** ` +
        `| ${chain.name} | ${timeAgo(tx.createdAt)}`
      );
    },
  );

  await interaction.editReply(
    v2Edit(
      historyCard({
        lines,
        page,
        totalPages: Math.max(
          1,
          Math.ceil((offset + lines.length) / LIMITS.maxHistoryPerPage),
        ),
        isTestnet,
        filter: type ? (TYPE_LABELS[type] ?? type) : undefined,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
