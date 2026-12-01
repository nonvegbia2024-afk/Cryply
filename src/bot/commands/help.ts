import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { commandHelpCard, helpCard } from "../components/cards.js";
import { v2Ephemeral } from "../components/ui.js";
import { PREFIX } from "../../utils/constants.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Learn how to use Cryply")
  .addStringOption((opt) =>
    opt
      .setName("command")
      .setDescription("Get help for a specific command")
      .addChoices(
        { name: "wallet", value: "wallet" },
        { name: "tip", value: "tip" },
        { name: "rain", value: "rain" },
        { name: "airdrop", value: "airdrop" },
        { name: "balance", value: "balance" },
        { name: "history", value: "history" },
        { name: "leaderboard", value: "leaderboard" },
        { name: "price", value: "price" },
        { name: "prices", value: "prices" },
        { name: "convert", value: "convert" },
        { name: "gas", value: "gas" },
        { name: "stats", value: "stats" },
        { name: "invite", value: "invite" },
        { name: "network", value: "network" },
      ),
  );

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
};

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const specificCmd = interaction.options.getString("command");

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

  await interaction.reply(
    v2Ephemeral(
      helpCard({
        chains: CHAIN_IDS.map((chainId) => {
          const chain = getChain(chainId);
          return { name: chain.name, nativeToken: chain.nativeToken };
        }),
        prefix: PREFIX,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
