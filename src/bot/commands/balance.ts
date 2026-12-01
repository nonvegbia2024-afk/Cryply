import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import * as txRepo from "../../database/repositories/transaction.repo.js";
import { getOrCreateWallet } from "../../core/wallet.service.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import { getOnChainBalances } from "../../core/balance.service.js";
import { getTokensForChain } from "../../blockchain/tokens.js";
import { getSupportedChainIds } from "../../blockchain/chains.js";
import { balanceCard, balancesCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("balance")
  .setDescription("Check your balances")
  .addStringOption((opt) =>
    opt
      .setName("chain")
      .setDescription("Specific chain (shows all if omitted)")
      .addChoices(
        ...CHAIN_IDS.map((c) => ({ name: getChain(c).name, value: c })),
      ),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const specificChain = interaction.options.getString("chain");
  const chains = specificChain
    ? [specificChain]
    : getSupportedChainIds(isTestnet);
  const user = await userRepo.findOrCreateUser(interaction.user.id);

  if (chains.length === 1) {
    const chainId = chains[0];
    const chain = getChain(chainId);
    const { address } = await getOrCreateWallet(
      interaction.user.id,
      chainId,
      isTestnet,
    );

    let onChain: Awaited<ReturnType<typeof getOnChainBalances>> = [];
    try {
      onChain = await getOnChainBalances(chainId, address, isTestnet);
    } catch {
      // RPC hiccups should never hide the internal balance.
    }

    const merged = new Map<
      string,
      { symbol: string; amount: string; decimals: number }
    >();
    for (const entry of onChain) {
      merged.set(entry.token, {
        symbol: entry.symbol,
        amount: entry.amount,
        decimals: entry.decimals,
      });
    }

    // Internal balance (tips, rain, airdrops) is spendable even before it is
    // withdrawn on-chain, so add it on top of the on-chain amount.
    const tracked: Array<{ token: string; symbol: string; decimals: number }> =
      [
        {
          token: "native",
          symbol: chain.nativeToken,
          decimals: chain.nativeDecimals,
        },
        ...getTokensForChain(chainId).map((token) => ({
          token: token.contractAddress,
          symbol: token.symbol,
          decimals: token.decimals,
        })),
      ];

    for (const entry of tracked) {
      const internal = await txRepo.getUserBalance(
        user.id,
        chainId,
        entry.token,
        isTestnet,
      );
      if (internal <= 0n) continue;

      const existing = merged.get(entry.token);
      merged.set(entry.token, {
        symbol: existing?.symbol ?? entry.symbol,
        amount: (BigInt(existing?.amount ?? 0) + internal).toString(),
        decimals: existing?.decimals ?? entry.decimals,
      });
    }

    await interaction.editReply(
      v2Edit(
        balanceCard({
          chainId,
          balances: [...merged.values()],
          isTestnet,
        }),
      ),
    );
  } else {
    // Summary across all chains (internal balances)
    const entries: Array<{
      chainId: string;
      amount: string;
      decimals: number;
      symbol: string;
    }> = [];

    for (const chainId of chains) {
      const chain = getChain(chainId);
      const internalBalance = await txRepo.getUserBalance(
        user.id,
        chainId,
        "native",
        isTestnet,
      );

      if (internalBalance > 0n) {
        entries.push({
          chainId,
          amount: internalBalance.toString(),
          decimals: chain.nativeDecimals,
          symbol: chain.nativeToken,
        });
      }
    }

    await interaction.editReply(
      v2Edit(balancesCard({ balances: entries, isTestnet })),
    );
  }
}

export default { data, execute } satisfies BotCommand;
