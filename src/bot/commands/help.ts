import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { commandHelpCard, helpCategoryCard } from "../components/cards.js";
import { helpCategoryMenu } from "../components/buttons.js";
import { v2Ephemeral } from "../components/ui.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import { availableCategories, helpCategory } from "../help-content.js";
import { isOwner } from "../../utils/owners.js";
import type { BotCommand } from "../client.js";

const COMMAND_HELP: Record<string, { usage: string; description: string }> = {
  wallet: {
    usage:
      "/wallet view | /wallet deposit <chain> | /wallet withdraw <chain> <address> <amount> <token>",
    description:
      "View wallets, get a deposit address, or withdraw tokens to an external address.",
  },
  tip: {
    usage: "/tip <user> <amount> <token> [chain]",
    description:
      "Send an instant off-chain tip. No gas, no fees. Example: `/tip @alice 0.01 ETH`",
  },
  rain: {
    usage: "/rain <amount> <token> [chain]",
    description:
      "Distribute tokens evenly among recent active members in the server.",
  },
  airdrop: {
    usage: "/airdrop <amount> <token> <slots> [chain]",
    description:
      "Create a first-come-first-served airdrop. Users click a button to claim. Expires after 1 hour.",
  },
  balance: {
    usage: "/balance [chain]",
    description:
      "Check your balances. Shows on-chain and internal (from tips) balances. Specify a chain for detail.",
  },
  deposit: {
    usage: "/deposit [chain]",
    description:
      "Show your deposit address for a chain, with a picker to switch chains.",
  },
  withdraw: {
    usage: "/withdraw <chain> <address> <amount> <token>",
    description:
      "Send funds from your Cryply balance to an external wallet address.",
  },
  history: {
    usage: "/history [type] [page]",
    description:
      "View your transaction history. Filter by: tips, rain, airdrops, deposits, withdrawals.",
  },
  leaderboard: {
    usage: "/leaderboard [limit]",
    description: "See the top tippers ranked by total tips sent.",
  },
  price: {
    usage: "/price <token>",
    description:
      "Check the current USD price and 24h change for any supported token.",
  },
  prices: {
    usage: "/prices [tokens]",
    description:
      "Market overview for the majors: BTC, ETH, SOL, LTC, TRX, POL and more.",
  },
  convert: {
    usage: "/convert <amount> <from> <to>",
    description:
      "Convert between coins or USD at the current spot price. Example: `/convert 50 usdt btc`",
  },
  gas: {
    usage: "/gas",
    description:
      "Compare the cost of a simple transfer on every supported chain before you withdraw.",
  },
  stats: {
    usage: "/stats",
    description: "Cryply usage stats: users, wallets, transactions, uptime.",
  },
  invite: {
    usage: "/invite",
    description: "Get the link to add Cryply to another server.",
  },
  network: {
    usage: "/network [mainnet|testnet]",
    description:
      "Switch between mainnet and testnet. Use testnet to try things out risk-free.",
  },
  owner: {
    usage: "/owner help | /owner stats | /owner ban | /owner broadcast",
    description: "Owner-only tools. Only IDs listed in OWNER_IDS can use them.",
  },
};

const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Browse Cryply commands by category")
  .addStringOption((opt) =>
    opt
      .setName("command")
      .setDescription("Get help for a specific command")
      .addChoices(
        ...Object.keys(COMMAND_HELP).map((name) => ({ name, value: name })),
      ),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const specificCmd = interaction.options.getString("command");
  const owner = isOwner(interaction.user.id);

  if (specificCmd && COMMAND_HELP[specificCmd]) {
    const help = COMMAND_HELP[specificCmd];
    await interaction.reply(
      v2Ephemeral(
        commandHelpCard({
          name: specificCmd,
          usage: help.usage,
          description: help.description,
        }),
      ),
    );
    return;
  }

  if (specificCmd === "owner" && !owner) {
    await interaction.reply(
      v2Ephemeral(
        commandHelpCard({
          name: "owner",
          usage: "/owner help",
          description:
            "Owner-only tools. Only IDs listed in OWNER_IDS can use them.",
        }),
      ),
    );
    return;
  }

  const category = helpCategory("overview", owner);
  await interaction.reply(
    v2Ephemeral(
      helpCategoryCard({
        category,
        chains: CHAIN_IDS.map((chainId) => {
          const chain = getChain(chainId);
          return { name: chain.name, nativeToken: chain.nativeToken };
        }),
      }),
      helpCategoryMenu(availableCategories(owner), category.id),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
