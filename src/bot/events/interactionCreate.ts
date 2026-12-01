import {
  type Client,
  type Interaction,
  MessageFlags,
  ChatInputCommandInteraction,
  type ButtonInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { commands } from "../client.js";
import {
  checkRateLimit,
  recordUsage,
  formatRetryAfter,
} from "../../utils/rate-limit.js";
import { logger } from "../../utils/logger.js";
import { PREFIX, BRAND } from "../../utils/constants.js";
import {
  brandCard,
  balancesCard,
  errorCard,
  leaderboardCard,
  pricesCard,
  walletsCard,
  helpCategoryCard,
  warnCard,
} from "../components/cards.js";
import { v2Edit, v2Ephemeral } from "../components/ui.js";
import { isOwner } from "../../utils/owners.js";
import { logError } from "../../utils/log-channel.js";
import { buildDepositView } from "../commands/deposit.js";
import { buildHelpView } from "../help-view.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import * as txRepo from "../../database/repositories/transaction.repo.js";
import { getOrCreateWallet } from "../../core/wallet.service.js";
import { getLeaderboardUSD } from "../../core/leaderboard.service.js";
import { getPrice } from "../../core/price.service.js";
import {
  CHAIN_IDS,
  getChain,
  getSupportedChainIds,
} from "../../blockchain/chains.js";
import { formatTokenAmount, formatUsd } from "../../utils/format.js";

const PRICE_SYMBOLS = ["ETH", "SOL", "AVAX", "POL", "ARB", "OP", "USDC", "BTC"];

export function registerInteractionHandler(client: Client): void {
  client.on("interactionCreate", async (interaction: Interaction) => {
    if (interaction.isAutocomplete()) {
      await handleAutocomplete(interaction);
    } else if (interaction.isChatInputCommand()) {
      await handleCommand(interaction);
    } else if (interaction.isButton()) {
      await handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      await handleSelectMenu(interaction);
    }
  });
}

async function handleCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const command = commands.get(interaction.commandName);
  if (!command) return;

  const rl = checkRateLimit(interaction.user.id, "command");
  if (!rl.allowed) {
    await interaction.reply(
      v2Ephemeral(
        warnCard(
          "Slow down",
          `Try again in **${formatRetryAfter(rl.retryAfterMs)}**.`,
        ),
      ),
    );
    return;
  }
  recordUsage(interaction.user.id, "command");

  try {
    await command.execute(interaction);
  } catch (err) {
    logger.error(
      { err, command: interaction.commandName, user: interaction.user.id },
      "Command execution failed",
    );
    logError(`Command failed: ${interaction.commandName}`, err, {
      User: `${interaction.user.tag} (${interaction.user.id})`,
      Guild: interaction.guild
        ? `${interaction.guild.name} (${interaction.guild.id})`
        : "DM",
    });
    const card = errorCard("Something went wrong. Please try again.");
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(v2Ephemeral(card));
    } else {
      await interaction.reply(v2Ephemeral(card));
    }
  }
}

async function handleButton(interaction: ButtonInteraction): Promise<void> {
  const id = interaction.customId;

  // Airdrop claim buttons are handled by the airdrop command itself
  if (id.startsWith("airdrop_claim:")) return;

  if (!id.startsWith("cryply:")) return;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const action = id.slice("cryply:".length);

  try {
    switch (action) {
      case "balance":
        return await btnBalance(interaction);
      case "wallet":
        return await btnWallet(interaction);
      case "deposit":
        return await btnDeposit(interaction);
      case "withdraw_info":
        return await btnWithdrawInfo(interaction);
      case "tip_info":
        return await btnTipInfo(interaction);
      case "leaderboard":
        return await btnLeaderboard(interaction);
      case "prices":
        return await btnPrices(interaction);
      case "help":
        return await btnHelp(interaction);
      default:
        await interaction.editReply(v2Edit(errorCard("Unknown action.")));
    }
  } catch (err) {
    logger.error(
      { err, action, user: interaction.user.id },
      "Button handler failed",
    );
    await interaction.editReply(v2Edit(errorCard("Something went wrong.")));
  }
}

// ---------------------------------------------------------------------------
// Button handlers
// ---------------------------------------------------------------------------

async function btnBalance(interaction: ButtonInteraction): Promise<void> {
  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const user = await userRepo.findOrCreateUser(interaction.user.id);

  const entries: Array<{
    chainId: string;
    amount: string;
    decimals: number;
    symbol: string;
  }> = [];

  for (const chainId of CHAIN_IDS) {
    const chain = getChain(chainId);
    const bal = await txRepo.getUserBalance(
      user.id,
      chainId,
      "native",
      isTestnet,
    );
    if (bal > 0n) {
      entries.push({
        chainId,
        amount: bal.toString(),
        decimals: chain.nativeDecimals,
        symbol: chain.nativeToken,
      });
    }
  }

  await interaction.editReply(
    v2Edit(balancesCard({ balances: entries, isTestnet })),
  );
}

async function btnWallet(interaction: ButtonInteraction): Promise<void> {
  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";

  const wallets: Array<{ chain: string; address: string }> = [];
  for (const chainId of getSupportedChainIds(isTestnet)) {
    const wallet = await getOrCreateWallet(
      interaction.user.id,
      chainId,
      isTestnet,
    );
    wallets.push({ chain: chainId, address: wallet.address });
  }

  await interaction.editReply(v2Edit(walletsCard({ wallets, isTestnet })));
}

async function btnDeposit(interaction: ButtonInteraction): Promise<void> {
  await interaction.editReply(
    v2Edit(
      brandCard()
        .setTitle("Deposit")
        .setDescription(
          "Pick a chain, then copy the address shown by the command.",
        )
        .addFields(
          { label: "Command", value: `\`${PREFIX}deposit <chain>\`` },
          {
            label: "Available chains",
            value: CHAIN_IDS.map((chainId) => `\`${chainId}\``).join("  "),
          },
        )
        .setFooter(BRAND.name),
    ),
  );
}

async function btnWithdrawInfo(interaction: ButtonInteraction): Promise<void> {
  await interaction.editReply(
    v2Edit(
      brandCard()
        .setTitle("Withdraw")
        .addFields(
          {
            label: "Command",
            value: `\`${PREFIX}withdraw <chain> <address> <amount> <token>\``,
          },
          {
            label: "Example",
            value: `\`${PREFIX}withdraw ethereum 0xYourAddress 0.01 ETH\``,
          },
          {
            label: "Note",
            value:
              "For privacy, this flow moves to DMs automatically when used in a server.",
          },
        )
        .setFooter(BRAND.name),
    ),
  );
}

async function btnTipInfo(interaction: ButtonInteraction): Promise<void> {
  await interaction.editReply(
    v2Edit(
      brandCard()
        .setTitle("Tip")
        .setDescription("Send crypto to anyone instantly.")
        .addFields(
          {
            label: "Command",
            value: `\`${PREFIX}tip @user <amount> <token> [chain]\``,
          },
          { label: "Example", value: `\`${PREFIX}tip @alice 0.01 ETH\`` },
          {
            label: "Works on",
            value: CHAIN_IDS.map((chainId) => getChain(chainId).name).join(
              "  |  ",
            ),
          },
        )
        .setFooter(BRAND.name),
    ),
  );
}

async function btnLeaderboard(interaction: ButtonInteraction): Promise<void> {
  const network = await userRepo.getUserNetwork(interaction.user.id);
  const isTestnet = network === "testnet";
  const entries = await getLeaderboardUSD(isTestnet, null, 10);

  if (entries.length === 0) {
    await interaction.editReply(
      v2Edit(
        leaderboardCard({
          lines: [],
          subtitle: "sorted by USD sent",
          isTestnet,
        }),
      ),
    );
    return;
  }

  const lines = entries.map(
    (entry) =>
      `**#${entry.rank}** <@${entry.discordId}> | **${entry.totalAmount}** | ${entry.totalTips} tips`,
  );

  await interaction.editReply(
    v2Edit(
      leaderboardCard({
        lines,
        subtitle: "sorted by USD sent",
        isTestnet,
      }),
    ),
  );
}

async function btnPrices(interaction: ButtonInteraction): Promise<void> {
  const rows: Array<{ symbol: string; price: string; change: string }> = [];

  for (const symbol of PRICE_SYMBOLS) {
    const info = await getPrice(symbol);
    if (!info) continue;
    const change = `${info.change24h >= 0 ? "+" : ""}${info.change24h.toFixed(2)}%`;
    rows.push({ symbol, price: formatUsd(info.price), change });
  }

  await interaction.editReply(v2Edit(pricesCard({ rows })));
}

async function btnHelp(interaction: ButtonInteraction): Promise<void> {
  await interaction.editReply(
    v2Edit(
      brandCard()
        .setTitle("Help")
        .addFields(
          {
            label: "Tipping",
            value: `\`${PREFIX}tip\`  \`${PREFIX}rain\`  \`${PREFIX}airdrop\``,
          },
          {
            label: "Wallet",
            value: `\`${PREFIX}deposit\`  \`${PREFIX}withdraw\`  \`${PREFIX}balance\`  \`${PREFIX}wallet\``,
          },
          {
            label: "Info",
            value: `\`${PREFIX}leaderboard\`  \`${PREFIX}price\`  \`${PREFIX}cryply\``,
          },
          {
            label: "Settings",
            value: `\`${PREFIX}network\`  \`${PREFIX}config\``,
          },
          {
            label: "Details",
            value: `Run \`${PREFIX}help <command>\` for full usage.`,
          },
        )
        .setFooter(BRAND.name),
    ),
  );
}

async function handleAutocomplete(
  interaction: import("discord.js").AutocompleteInteraction,
): Promise<void> {
  const command = commands.get(interaction.commandName);
  if (!command?.autocomplete) {
    // Discord expects a response within 3s or the picker shows an error.
    await interaction.respond([]).catch(() => {});
    return;
  }

  try {
    await command.autocomplete(interaction);
  } catch (err) {
    logger.warn({ err }, "Autocomplete failed");
    await interaction.respond([]).catch(() => {});
  }
}

async function handleSelectMenu(
  interaction: StringSelectMenuInteraction,
): Promise<void> {
  const id = interaction.customId;

  try {
    if (id === "help:category") {
      const owner = isOwner(interaction.user.id);
      const view = buildHelpView(owner, interaction.values[0]);
      await interaction.update(v2Edit(view.card, ...view.rows));
      return;
    }

    if (id.startsWith("help:command:")) {
      const owner = isOwner(interaction.user.id);
      const categoryId = id.split(":")[2] ?? "overview";
      const view = buildHelpView(owner, categoryId, interaction.values[0]);
      await interaction.update(v2Edit(view.card, ...view.rows));
      return;
    }

    if (id === "deposit:chain") {
      const network = await userRepo.getUserNetwork(interaction.user.id);
      const isTestnet = network === "testnet";
      const view = await buildDepositView(
        interaction.user.id,
        isTestnet,
        interaction.values[0],
      );
      await interaction.update(v2Edit(view.card, view.menu));
      return;
    }

    await interaction.reply(v2Ephemeral(errorCard("Unknown menu.")));
  } catch (err) {
    logger.error({ err, customId: id }, "Select menu failed");
    if (!interaction.replied && !interaction.deferred) {
      await interaction
        .reply(v2Ephemeral(errorCard("Something went wrong. Try again.")))
        .catch(() => {});
    }
  }
}
