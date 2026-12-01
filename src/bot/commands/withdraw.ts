import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import { withdraw } from "../../core/withdraw.service.js";
import { findToken, normalizeTokenSymbol } from "../../blockchain/tokens.js";
import {
  isValidAddress,
  addressValidationError,
} from "../../blockchain/address.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import { errorCard, withdrawCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import { parseTokenAmount } from "../../utils/format.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("withdraw")
  .setDescription("Withdraw funds to an external wallet")
  .addStringOption((opt) =>
    opt
      .setName("chain")
      .setDescription("Chain to withdraw on")
      .setRequired(true)
      .addChoices(
        ...CHAIN_IDS.map((c) => ({ name: getChain(c).name, value: c })),
      ),
  )
  .addStringOption((opt) =>
    opt
      .setName("address")
      .setDescription("Destination address")
      .setRequired(true),
  )
  .addNumberOption((opt) =>
    opt
      .setName("amount")
      .setDescription("How much to send")
      .setRequired(true)
      .setMinValue(0),
  )
  .addStringOption((opt) =>
    opt
      .setName("token")
      .setDescription("Token: native coin, USDT, USDC, DAI and more")
      .setRequired(true),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";

  const chainId = interaction.options.getString("chain", true);
  const toAddress = interaction.options.getString("address", true).trim();
  const amount = interaction.options.getNumber("amount", true);
  const tokenSymbol = normalizeTokenSymbol(
    interaction.options.getString("token", true).trim(),
  ).trim();

  const chain = getChain(chainId);

  if (!isValidAddress(chainId, toAddress)) {
    await interaction.editReply(
      v2Edit(errorCard(addressValidationError(chainId))),
    );
    return;
  }

  let token = "native";
  let decimals = chain.nativeDecimals;
  if (tokenSymbol !== chain.nativeToken) {
    const tokenInfo = findToken(tokenSymbol, chainId);
    if (!tokenInfo) {
      await interaction.editReply(
        v2Edit(errorCard(`Token ${tokenSymbol} not found on ${chain.name}.`)),
      );
      return;
    }
    token = tokenInfo.contractAddress;
    decimals = tokenInfo.decimals;
  }

  const rawAmount = parseTokenAmount(amount.toString(), decimals);
  if (rawAmount <= 0n) {
    await interaction.editReply(
      v2Edit(errorCard("Amount must be greater than zero.")),
    );
    return;
  }

  const result = await withdraw(
    interaction.user.id,
    toAddress,
    rawAmount.toString(),
    tokenSymbol,
    chainId,
    token,
    decimals,
    isTestnet,
  );

  if (!result.success) {
    await interaction.editReply(v2Edit(errorCard(result.error!)));
    return;
  }

  await interaction.editReply(
    v2Edit(
      withdrawCard({
        chainId,
        txHash: result.txHash!,
        amount: rawAmount.toString(),
        decimals,
        tokenSymbol,
        toAddress,
        isTestnet,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
