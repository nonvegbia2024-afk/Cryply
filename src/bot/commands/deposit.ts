import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import { getOrCreateWallet } from "../../core/wallet.service.js";
import {
  CHAIN_IDS,
  getChain,
  getSupportedChainIds,
} from "../../blockchain/chains.js";
import { brandCard, depositCard } from "../components/cards.js";
import { depositChainMenu } from "../components/buttons.js";
import { v2Edit } from "../components/ui.js";
import { BRAND } from "../../utils/constants.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("deposit")
  .setDescription("Get your deposit address for a chain")
  .addStringOption((opt) =>
    opt
      .setName("chain")
      .setDescription("Which chain to deposit on")
      .addChoices(
        ...CHAIN_IDS.map((c) => ({ name: getChain(c).name, value: c })),
      ),
  );

/** Shared by the command and the `deposit:chain` dropdown. */
export async function buildDepositView(
  discordId: string,
  isTestnet: boolean,
  chainId?: string,
) {
  if (!chainId) {
    const card = brandCard()
      .setTitle("Deposit")
      .setDescription(
        `Pick a chain below to see your address on **${isTestnet ? "testnet" : "mainnet"}**. ` +
          "Every chain has its own address — never send funds to the wrong network.",
      )
      .addFields(
        ...getSupportedChainIds(isTestnet).map((id) => {
          const chain = getChain(id);
          return {
            label: chain.name,
            value: `\`${chain.nativeToken}\` deposits`,
          };
        }),
      )
      .setFooter(`${BRAND.name} | choose a chain to continue`);

    return {
      card,
      menu: depositChainMenu(isTestnet),
    };
  }

  const { address } = await getOrCreateWallet(discordId, chainId, isTestnet);
  return {
    card: depositCard({ chain: chainId, address, isTestnet }),
    menu: depositChainMenu(isTestnet, chainId),
  };
}

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const chainId = interaction.options.getString("chain") ?? undefined;
  const view = await buildDepositView(interaction.user.id, isTestnet, chainId);

  await interaction.editReply(v2Edit(view.card, view.menu));
}

export default { data, execute } satisfies BotCommand;
