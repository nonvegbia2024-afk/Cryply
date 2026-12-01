import {
  MessageFlags,
  ComponentType,
  type Message,
  type GuildMember,
  type ButtonInteraction,
} from "discord.js";
import { ethers } from "ethers";
import { PublicKey } from "@solana/web3.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import { findToken } from "../../blockchain/tokens.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import * as txRepo from "../../database/repositories/transaction.repo.js";
import * as airdropRepo from "../../database/repositories/airdrop.repo.js";
import * as configRepo from "../../database/repositories/config.repo.js";
import { handleAdminCommand } from "./admin.js";
import {
  getOrCreateWallet,
  getAllWallets,
  getPrivateKey,
} from "../../core/wallet.service.js";
import { dmUserIfEnabled, logToChannel } from "../notifications.js";
import { activeClient } from "../client.js";
import {
  checkRateLimit,
  recordUsage,
  formatRetryAfter,
  type RateLimitAction,
} from "../../utils/rate-limit.js";
import { logSecurityEvent } from "../../utils/security.js";
import { sendTip } from "../../core/tip.service.js";
import { sendRain } from "../../core/rain.service.js";
import {
  getLeaderboard,
  getLeaderboardUSD,
  getLeaderboardTips,
} from "../../core/leaderboard.service.js";
import { getPrice, getPrices } from "../../core/price.service.js";
import { withdraw } from "../../core/withdraw.service.js";
import { createAirdrop, claimAirdrop } from "../../core/airdrop.service.js";
import * as alchemyApi from "../../blockchain/alchemy.js";
import { getSolBalance } from "../../blockchain/solana.js";
import {
  parseTokenAmount,
  formatTokenAmount,
  formatUsd,
} from "../../utils/format.js";
import {
  airdropCard,
  balanceCard,
  balancesCard,
  brandCard,
  commandHelpCard,
  depositCard,
  errorCard,
  helpCard,
  leaderboardCard,
  networkCard,
  priceCard,
  rainCard,
  settingsCard,
  successCard,
  tipCard,
  walletsCard,
  warnCard,
  withdrawCard,
} from "../components/cards.js";
import {
  Card,
  networkLabel as networkName,
  v2,
  v2Edit,
} from "../components/ui.js";
import {
  airdropClaimButton,
  tipActionRow,
  depositActionRow,
  withdrawActionRow,
  cryplyMenuRow1,
  cryplyMenuRow2,
} from "../components/buttons.js";
import { BRAND, COLORS, PREFIX, LIMITS } from "../../utils/constants.js";

const COMMAND_HELP: Record<string, { usage: string; description: string }> = {
  tip: {
    usage: `${PREFIX}tip @user <amount> <token> [chain]`,
    description:
      "Send an instant off-chain tip. Example: `$tip @alice 0.01 ETH ethereum`",
  },
  rain: {
    usage: `${PREFIX}rain <amount> <token> [chain]`,
    description: "Split tokens evenly across active server members.",
  },
  airdrop: {
    usage: `${PREFIX}airdrop <amount> <token> <slots> [chain]`,
    description:
      "Drop tokens for the first N people to claim. Example: `$airdrop 1 ETH 10`",
  },
  balance: {
    usage: `${PREFIX}balance [chain]`,
    description: "Check your balance. Add a chain name for on-chain detail.",
  },
  wallet: {
    usage: `${PREFIX}wallet [deposit <chain> | withdraw <chain> <address> <amount> <token>]`,
    description: "View wallets, get a deposit address, or withdraw funds.",
  },
  deposit: {
    usage: `${PREFIX}deposit <chain>`,
    description: "Get your deposit address for a chain.",
  },
  withdraw: {
    usage: `${PREFIX}withdraw <chain> <address> <amount> <token>`,
    description: "Withdraw tokens to an external wallet address.",
  },
  network: {
    usage: `${PREFIX}network [mainnet|testnet]`,
    description: "View or switch your active network.",
  },
  price: {
    usage: `${PREFIX}price <token>`,
    description: "Get the current USD price and 24h change for a token.",
  },
  leaderboard: {
    usage: `${PREFIX}leaderboard [token] [tips]`,
    description:
      "Top tippers sorted by USD sent. Filter by token (e.g. `eth`) or switch to count mode with `tips`.",
  },
  config: {
    usage: `${PREFIX}config`,
    description: "View your current settings.",
  },
  notifications: {
    usage: `${PREFIX}notifications [on|off]`,
    description:
      "Toggle DM notifications for tips, rain, airdrops, and deposits.",
  },
  privatekey: {
    usage: `${PREFIX}privatekey <chain>`,
    description:
      "Export your private key for a chain. DMs only — type CONFIRM when prompted.",
  },
  cryply: {
    usage: `${PREFIX}cryply`,
    description: "Bot overview, stats, and quick-action buttons.",
  },
};

/**
 * Check a per-action rate limit and reply with an error card if exceeded.
 * Returns true if the user is rate limited (caller should return early).
 */
async function isRateLimited(
  message: Message,
  action: RateLimitAction,
): Promise<boolean> {
  const result = checkRateLimit(message.author.id, action);
  if (!result.allowed) {
    const retryStr = formatRetryAfter(result.retryAfterMs);
    await message.reply(
      v2(
        warnCard(
          "Slow down",
          `You're doing that too fast.\n` +
            `Limit: **${result.limitLabel}**\n` +
            `Try again in **${retryStr}**.`,
        ),
      ),
    );
    logSecurityEvent({
      type: "RATE_LIMITED",
      discordId: message.author.id,
      extra: {
        action,
        limitLabel: result.limitLabel ?? "",
        retryAfterMs: result.retryAfterMs,
      },
    });
    return true;
  }
  return false;
}

/**
 * For sensitive commands (withdraw/deposit): if in a guild channel, redirect to DMs.
 * Returns true if redirected to DMs, false if already in a DM.
 */
async function redirectToDm(message: Message): Promise<boolean> {
  if (!message.guild) return false;
  try {
    await message.reply(
      v2(
        warnCard(
          "Sent to DMs",
          "Wallet operations are handled privately. Check your DMs.",
        ),
      ),
    );
  } catch {
    // channel permissions issue
  }
  return true;
}

export async function handlePrefixCommand(message: Message): Promise<void> {
  const content = message.content.slice(PREFIX.length).trim();
  if (!content) return;

  const parts = content.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  // General command-rate gate — catches spam before any DB work
  if (cmd !== "admin") {
    const rl = checkRateLimit(message.author.id, "command");
    if (!rl.allowed) {
      const retryStr = formatRetryAfter(rl.retryAfterMs);
      await message.reply(
        v2(
          warnCard(
            "Too many commands",
            `Max 15 commands per minute. Try again in **${retryStr}**.`,
          ),
        ),
      );
      logSecurityEvent({
        type: "COMMAND_SPAM",
        discordId: message.author.id,
        extra: { cmd, retryAfterMs: rl.retryAfterMs },
      });
      return;
    }
    recordUsage(message.author.id, "command");
  }

  // Check if user is banned (skip admin commands so admins can unban)
  if (cmd !== "admin") {
    try {
      const banned = await configRepo.isUserBanned(message.author.id);
      if (banned) {
        await message.reply(
          v2(errorCard("You have been banned from using Cryply.")),
        );
        return;
      }
    } catch {
      // DB table may not exist yet — ignore and continue
    }
  }

  switch (cmd) {
    case "help":
      return handleHelp(message, args);
    case "tip":
      return handleTip(message, args);
    case "balance":
      return handleBalance(message, args);
    case "network":
      return handleNetwork(message, args);
    case "price":
      return handlePrice(message, args);
    case "wallet":
      return handleWallet(message, args);
    case "rain":
      return handleRain(message, args);
    case "airdrop":
      return handleAirdrop(message, args);
    case "leaderboard":
      return handleLeaderboard(message, args);
    // top-level aliases
    case "withdraw":
      return handleWithdrawAlias(message, args);
    case "deposit":
      return handleDepositAlias(message, args);
    // extras
    case "cryply":
      return handleCryply(message);
    case "config":
      return handleConfig(message);
    case "notifications":
      return handleNotifications(message, args);
    case "privatekey":
      return handlePrivateKey(message, args);
    // admin
    case "admin":
      return handleAdminCommand(message, args);
    default:
      await message.reply(
        v2(
          errorCard(
            `Unknown command \`${PREFIX}${cmd}\`. Use \`${PREFIX}help\` for a list of commands.`,
          ),
        ),
      );
  }
}

// ---------------------------------------------------------------------------
// HELP
// ---------------------------------------------------------------------------

async function handleHelp(message: Message, args: string[]): Promise<void> {
  const specificCmd = args[0]?.toLowerCase();

  if (specificCmd && COMMAND_HELP[specificCmd]) {
    const help = COMMAND_HELP[specificCmd];
    await message.reply(
      v2(
        commandHelpCard({
          name: specificCmd,
          usage: help.usage,
          description: help.description,
        }),
      ),
    );
    return;
  }

  await message.reply(
    v2(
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

// ---------------------------------------------------------------------------
// TIP
// ---------------------------------------------------------------------------

async function handleTip(message: Message, args: string[]): Promise<void> {
  if (await isRateLimited(message, "tip")) return;

  const targets = [...message.mentions.users.values()].filter(
    (u) => !u.bot && u.id !== message.author.id,
  );
  if (targets.length === 0) {
    await message.reply(v2(errorCard(`Usage: \`${COMMAND_HELP.tip.usage}\``)));
    return;
  }

  const nonMentionArgs = args.filter((a) => !a.match(/^<@!?\d+>$/));
  const [amountStr, tokenRaw, chainArg] = nonMentionArgs;

  if (!amountStr || !tokenRaw) {
    await message.reply(v2(errorCard(`Usage: \`${COMMAND_HELP.tip.usage}\``)));
    return;
  }

  const totalAmount = parseFloat(amountStr);
  if (isNaN(totalAmount) || totalAmount <= 0) {
    await message.reply(v2(errorCard("Invalid amount")));
    return;
  }

  const tokenSymbol = tokenRaw.toUpperCase();
  const chainId = chainArg?.toLowerCase() || "ethereum";

  if (!CHAIN_IDS.includes(chainId)) {
    await message.reply(
      v2(
        errorCard(
          `Unknown chain \`${chainId}\`. Valid: ${CHAIN_IDS.join(", ")}`,
        ),
      ),
    );
    return;
  }

  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const chain = getChain(chainId);

  let token = "native";
  let decimals = chain.nativeDecimals;
  if (tokenSymbol !== chain.nativeToken) {
    const tokenInfo = findToken(tokenSymbol, chainId);
    if (!tokenInfo) {
      await message.reply(
        v2(errorCard(`Token ${tokenSymbol} not found on ${chain.name}`)),
      );
      return;
    }
    token = tokenInfo.contractAddress;
    decimals = tokenInfo.decimals;
  }

  // Per-recipient amount (split evenly)
  const perAmountStr = (totalAmount / targets.length).toFixed(
    decimals > 8 ? 8 : decimals,
  );
  const rawPerAmount = parseTokenAmount(perAmountStr, decimals).toString();
  const rawTotalAmount = parseTokenAmount(amountStr, decimals).toString();

  const failed: string[] = [];
  const succeeded: string[] = [];

  for (const target of targets) {
    const result = await sendTip(
      message.author.id,
      target.id,
      rawPerAmount,
      tokenSymbol,
      chainId,
      token,
      isTestnet,
      decimals,
    );
    if (result.success) {
      succeeded.push(target.id);
      recordUsage(message.author.id, "tip");
    } else {
      failed.push(`<@${target.id}> (${result.error})`);
      // Stop early on first failure (likely insufficient balance)
      break;
    }
  }

  // Alert if user hit the per-minute tip cap in a single burst
  if (succeeded.length >= 5) {
    logSecurityEvent({
      type: "TIP_BURST_DETECTED",
      discordId: message.author.id,
      extra: { recipients: succeeded.length, tokenSymbol, chainId },
    });
  }

  if (succeeded.length === 0) {
    await message.reply(v2(errorCard(failed[0] ?? "Tip failed")));
    return;
  }

  const formattedPer = formatTokenAmount(rawPerAmount, decimals);
  const formattedTotal = formatTokenAmount(
    (BigInt(rawPerAmount) * BigInt(succeeded.length)).toString(),
    decimals,
  );
  const recipientList = succeeded.map((id) => `<@${id}>`).join(", ");
  const tipLabel = `${formattedTotal} ${tokenSymbol}`;

  const card = tipCard({
    senderTag: message.author.displayName,
    receiverTag:
      succeeded.length > 1 ? `${succeeded.length} recipients` : recipientList,
    amount: rawPerAmount,
    decimals,
    tokenSymbol,
    chainId,
    isTestnet,
  })
    .setDescription(
      `<@${message.author.id}> tipped ${recipientList} on **${chain.name}**`,
    )
    .addFields({
      label: "Total",
      value: `\`${tipLabel}\` split ${succeeded.length > 1 ? `across **${succeeded.length}** recipients` : "to one recipient"}`,
    });

  if (failed.length > 0) {
    card.addFields({ label: "Failed", value: failed.join("\n") });
  }

  await message.reply(v2(card, tipActionRow()));

  // Log to guild channel
  logToChannel(message.guild?.id, [
    brandCard()
      .setColor(COLORS.success)
      .setTitle("Tip sent")
      .setDescription(
        `<@${message.author.id}> tipped **${tipLabel}** to ${recipientList} on ${chain.name}`,
      )
      .setFooter(`${BRAND.name} | ${chain.name} | ${networkName(isTestnet)}`),
  ]).catch(() => {});

  // DM each recipient
  for (const targetId of succeeded) {
    dmUserIfEnabled(targetId, [
      brandCard()
        .setColor(COLORS.success)
        .setTitle("You received a tip")
        .setDescription(
          `<@${message.author.id}> sent you **${formattedPer} ${tokenSymbol}** on **${chain.name}** (${networkName(isTestnet)})`,
        )
        .setFooter(
          `Use ${PREFIX}balance to check your balance | ${BRAND.name}`,
        ),
    ]).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// BALANCE
// ---------------------------------------------------------------------------

async function handleBalance(message: Message, args: string[]): Promise<void> {
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const specificChain = args[0]?.toLowerCase();

  if (specificChain && !CHAIN_IDS.includes(specificChain)) {
    await message.reply(
      v2(
        errorCard(
          `Unknown chain \`${specificChain}\`. Valid: ${CHAIN_IDS.join(", ")}`,
        ),
      ),
    );
    return;
  }

  const user = await userRepo.findOrCreateUser(message.author.id);

  if (specificChain) {
    const chain = getChain(specificChain);
    const { address } = await getOrCreateWallet(
      message.author.id,
      specificChain,
      isTestnet,
    );
    const balances: Array<{
      symbol: string;
      amount: string;
      decimals: number;
    }> = [];

    let nativeBalance: string;
    if (chain.type === "solana") {
      nativeBalance = await getSolBalance(address, isTestnet);
    } else {
      nativeBalance = await alchemyApi.getBalance(
        specificChain,
        address,
        isTestnet,
      );
    }

    const internalBalance = await txRepo.getUserBalance(
      user.id,
      specificChain,
      "native",
      isTestnet,
    );
    const totalNative = (BigInt(nativeBalance) + internalBalance).toString();
    balances.push({
      symbol: chain.nativeToken,
      amount: totalNative,
      decimals: chain.nativeDecimals,
    });

    if (chain.type === "evm") {
      try {
        const tokenBals = await alchemyApi.getTokenBalances(
          specificChain,
          address,
          isTestnet,
        );
        for (const tb of tokenBals) {
          const meta = await alchemyApi.getTokenMetadata(
            specificChain,
            tb.contractAddress,
            isTestnet,
          );
          if (meta.symbol) {
            balances.push({
              symbol: meta.symbol,
              amount: tb.balance,
              decimals: meta.decimals ?? 18,
            });
          }
        }
      } catch {
        // Token balance fetch may fail on some chains
      }
    }

    await message.reply(
      v2(balanceCard({ chainId: specificChain, balances, isTestnet })),
    );
  } else {
    const entries: Array<{
      chainId: string;
      amount: string;
      decimals: number;
      symbol: string;
    }> = [];

    for (const chainId of CHAIN_IDS) {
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

    await message.reply(v2(balancesCard({ balances: entries, isTestnet })));
  }
}

// ---------------------------------------------------------------------------
// NETWORK
// ---------------------------------------------------------------------------

async function handleNetwork(message: Message, args: string[]): Promise<void> {
  const mode = args[0]?.toLowerCase();

  if (!mode) {
    const current = await userRepo.getUserNetwork(message.author.id);
    await message.reply(
      v2(networkCard({ mode: current === "testnet" ? "testnet" : "mainnet" })),
    );
    return;
  }

  if (mode !== "mainnet" && mode !== "testnet") {
    await message.reply(v2(errorCard("Use `mainnet` or `testnet`")));
    return;
  }

  await userRepo.findOrCreateUser(message.author.id);
  await userRepo.setUserNetwork(message.author.id, mode);

  await message.reply(
    v2(
      successCard(
        "Network switched",
        `Now using **${mode}**. All commands will use ${mode} endpoints.`,
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// PRICE
// ---------------------------------------------------------------------------

async function handlePrice(message: Message, args: string[]): Promise<void> {
  const symbol = args[0]?.toUpperCase();
  if (!symbol) {
    await message.reply(
      v2(errorCard(`Usage: \`${COMMAND_HELP.price.usage}\``)),
    );
    return;
  }

  const info = await getPrice(symbol);
  if (!info) {
    await message.reply(
      v2(errorCard(`Price data not available for **${symbol}**`)),
    );
    return;
  }

  await message.reply(
    v2(
      priceCard({
        symbol,
        price: info.price,
        change24h: info.change24h,
      }),
    ),
  );
}

// ---------------------------------------------------------------------------
// WALLET — view / deposit / withdraw subcommands
// ---------------------------------------------------------------------------

async function handleWallet(message: Message, args: string[]): Promise<void> {
  const sub = args[0]?.toLowerCase();

  if (sub === "deposit") {
    return handleDepositFlow(message, args.slice(1));
  }

  if (sub === "withdraw") {
    return handleWithdrawFlow(message, args.slice(1));
  }

  // Default: view all wallets
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  const wallets = await getAllWallets(message.author.id, isTestnet);

  await message.reply(
    v2(
      walletsCard({
        wallets: wallets.map((wallet: { chain: string; address: string }) => ({
          chain: wallet.chain,
          address: wallet.address,
        })),
        isTestnet,
      }),
    ),
  );
}

// ---------------------------------------------------------------------------
// DEPOSIT — core flow (used by $wallet deposit and $deposit alias)
// ---------------------------------------------------------------------------

async function handleDepositFlow(
  message: Message,
  args: string[],
): Promise<void> {
  const shouldRedirect = await redirectToDm(message);

  const chainId = args[0]?.toLowerCase();
  if (!chainId || !CHAIN_IDS.includes(chainId)) {
    const errCard = errorCard(
      `Specify a valid chain: ${CHAIN_IDS.join(", ")}\nUsage: \`${COMMAND_HELP.deposit.usage}\``,
    );
    if (shouldRedirect) {
      await message.author.send(v2(errCard)).catch(() => {});
    } else {
      await message.reply(v2(errCard));
    }
    return;
  }

  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const result = await getOrCreateWallet(message.author.id, chainId, isTestnet);

  const card = depositCard({
    chain: chainId,
    address: result.address,
    isTestnet,
  });

  if (shouldRedirect) {
    await message.author.send(v2(card, depositActionRow())).catch(() => {});
  } else {
    await message.reply(v2(card, depositActionRow()));
  }

  // If this is a newly created wallet, DM the private key to the user
  if (result.isNew && result.newPrivateKey) {
    const chain = getChain(chainId);
    await message.author
      .send(
        v2(
          new Card()
            .setColor(COLORS.danger)
            .setAuthor(`${BRAND.name} | security`)
            .setTitle(`New ${chain.name} wallet created`)
            .setDescription(
              "Save this private key somewhere safe. It will not be shown again.",
            )
            .addFields(
              {
                label: "Private key",
                value: `\`\`\`\n${result.newPrivateKey}\n\`\`\``,
              },
              {
                label: "Warning",
                value: `**Never share this with anyone.** Use \`${PREFIX}privatekey ${chainId}\` to export it again.`,
              },
            )
            .setFooter(`Keep this secret | ${BRAND.name}`),
        ),
      )
      .catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// WITHDRAW — core flow (used by $wallet withdraw and $withdraw alias)
// ---------------------------------------------------------------------------

async function handleWithdrawFlow(
  message: Message,
  args: string[],
): Promise<void> {
  if (await isRateLimited(message, "withdraw")) return;

  const shouldRedirect = await redirectToDm(message);

  const [chainArg, toAddress, amountStr, tokenRaw] = args;

  if (!chainArg || !toAddress || !amountStr || !tokenRaw) {
    const errCard = errorCard(`Usage: \`${COMMAND_HELP.withdraw.usage}\``);
    if (shouldRedirect) {
      await message.author.send(v2(errCard)).catch(() => {});
    } else {
      await message.reply(v2(errCard));
    }
    return;
  }

  const chainId = chainArg.toLowerCase();
  if (!CHAIN_IDS.includes(chainId)) {
    const errCard = errorCard(
      `Unknown chain \`${chainId}\`. Valid: ${CHAIN_IDS.join(", ")}`,
    );
    if (shouldRedirect) {
      await message.author.send(v2(errCard)).catch(() => {});
    } else {
      await message.reply(v2(errCard));
    }
    return;
  }

  const chain = getChain(chainId);

  if (chain.type === "solana") {
    try {
      new PublicKey(toAddress);
    } catch {
      const errCard = errorCard("Invalid Solana address");
      if (shouldRedirect) {
        await message.author.send(v2(errCard)).catch(() => {});
      } else {
        await message.reply(v2(errCard));
      }
      return;
    }
  } else {
    if (!ethers.isAddress(toAddress)) {
      const errCard = errorCard("Invalid EVM address");
      if (shouldRedirect) {
        await message.author.send(v2(errCard)).catch(() => {});
      } else {
        await message.reply(v2(errCard));
      }
      return;
    }
  }

  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) {
    const errCard = errorCard("Invalid amount");
    if (shouldRedirect) {
      await message.author.send(v2(errCard)).catch(() => {});
    } else {
      await message.reply(v2(errCard));
    }
    return;
  }

  const tokenSymbol = tokenRaw.toUpperCase();
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  let token = "native";
  let decimals = chain.nativeDecimals;
  if (tokenSymbol !== chain.nativeToken) {
    const tokenInfo = findToken(tokenSymbol, chainId);
    if (!tokenInfo) {
      const errCard = errorCard(
        `Token ${tokenSymbol} not found on ${chain.name}`,
      );
      if (shouldRedirect) {
        await message.author.send(v2(errCard)).catch(() => {});
      } else {
        await message.reply(v2(errCard));
      }
      return;
    }
    token = tokenInfo.contractAddress;
    decimals = tokenInfo.decimals;
  }

  // Send "processing" notice
  const processingCard = brandCard()
    .setTitle("Processing withdrawal")
    .setDescription(
      "Broadcasting your transaction to the network. Please wait.",
    );
  let processingMsg: import("discord.js").Message | null = null;
  if (shouldRedirect) {
    processingMsg = await message.author
      .send(v2(processingCard))
      .catch(() => null);
  }

  const rawAmount = parseTokenAmount(amountStr, decimals).toString();
  const result = await withdraw(
    message.author.id,
    toAddress,
    rawAmount,
    tokenSymbol,
    chainId,
    token,
    decimals,
    isTestnet,
  );

  if (processingMsg) {
    await processingMsg.delete().catch(() => {});
  }

  if (!result.success) {
    const errCard = errorCard(result.error!);
    if (shouldRedirect) {
      await message.author.send(v2(errCard)).catch(() => {});
    } else {
      await message.reply(v2(errCard));
    }
    return;
  }

  recordUsage(message.author.id, "withdraw");

  const resultCard = withdrawCard({
    chainId,
    txHash: result.txHash!,
    amount: rawAmount,
    decimals,
    tokenSymbol,
    toAddress,
    isTestnet,
  });

  if (shouldRedirect) {
    await message.author
      .send(v2(resultCard, withdrawActionRow()))
      .catch(() => {});
  } else {
    await message.reply(v2(resultCard, withdrawActionRow()));
  }
}

// Top-level aliases
async function handleDepositAlias(
  message: Message,
  args: string[],
): Promise<void> {
  return handleDepositFlow(message, args);
}

async function handleWithdrawAlias(
  message: Message,
  args: string[],
): Promise<void> {
  return handleWithdrawFlow(message, args);
}

// ---------------------------------------------------------------------------
// RAIN
// ---------------------------------------------------------------------------

async function handleRain(message: Message, args: string[]): Promise<void> {
  if (await isRateLimited(message, "rain")) return;

  const [amountStr, tokenRaw, chainArg] = args;
  if (!amountStr || !tokenRaw) {
    await message.reply(v2(errorCard(`Usage: \`${COMMAND_HELP.rain.usage}\``)));
    return;
  }

  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) {
    await message.reply(v2(errorCard("Invalid amount")));
    return;
  }

  const tokenSymbol = tokenRaw.toUpperCase();
  const chainId = chainArg?.toLowerCase() || "ethereum";

  if (!CHAIN_IDS.includes(chainId)) {
    await message.reply(
      v2(
        errorCard(
          `Unknown chain \`${chainId}\`. Valid: ${CHAIN_IDS.join(", ")}`,
        ),
      ),
    );
    return;
  }

  const guild = message.guild;
  if (!guild) {
    await message.reply(
      v2(errorCard("This command can only be used in servers")),
    );
    return;
  }

  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const chain = getChain(chainId);

  let token = "native";
  let decimals = chain.nativeDecimals;
  if (tokenSymbol !== chain.nativeToken) {
    const tokenInfo = findToken(tokenSymbol, chainId);
    if (!tokenInfo) {
      await message.reply(
        v2(errorCard(`Token ${tokenSymbol} not found on ${chain.name}`)),
      );
      return;
    }
    token = tokenInfo.contractAddress;
    decimals = tokenInfo.decimals;
  }

  const members = await guild.members.fetch({ limit: 100 });
  const eligible = members
    .filter((m: GuildMember) => !m.user.bot && m.user.id !== message.author.id)
    .map((m: GuildMember) => m.user.id)
    .slice(0, LIMITS.maxRainRecipients);

  if (eligible.length === 0) {
    await message.reply(v2(errorCard("No eligible recipients")));
    return;
  }

  const rawAmount = parseTokenAmount(amountStr, decimals).toString();
  const result = await sendRain(
    message.author.id,
    eligible,
    rawAmount,
    tokenSymbol,
    chainId,
    token,
    isTestnet,
  );

  if (!result.success) {
    await message.reply(v2(errorCard(result.error!)));
    return;
  }

  recordUsage(message.author.id, "rain");

  const formattedTotal = formatTokenAmount(result.totalAmount, decimals);
  const formattedPer = formatTokenAmount(result.perUser, decimals);

  await message.reply(
    v2(
      rainCard({
        senderTag: message.author.displayName,
        totalAmount: result.totalAmount,
        perUser: result.perUser,
        decimals,
        tokenSymbol,
        recipients: result.recipients,
        chainId,
        isTestnet,
      }),
    ),
  );

  // Log to guild channel
  logToChannel(message.guild?.id, [
    brandCard()
      .setColor(COLORS.info)
      .setTitle("Rain")
      .setDescription(
        `<@${message.author.id}> rained **${formattedTotal} ${tokenSymbol}** (${formattedPer} each) on ${chain.name}`,
      )
      .addFields({ label: "Recipients", value: `${result.recipients}` })
      .setFooter(`${BRAND.name} | ${chain.name} | ${networkName(isTestnet)}`),
  ]).catch(() => {});

  // DM each recipient
  if (result.recipientIds) {
    for (const recipientId of result.recipientIds) {
      dmUserIfEnabled(recipientId, [
        brandCard()
          .setColor(COLORS.info)
          .setTitle("You were rained on")
          .setDescription(
            `<@${message.author.id}> rained **${formattedPer} ${tokenSymbol}** on **${chain.name}** (${networkName(isTestnet)})`,
          )
          .setFooter(
            `Use ${PREFIX}balance to check your balance | ${BRAND.name}`,
          ),
      ]).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// AIRDROP
// ---------------------------------------------------------------------------

async function handleAirdrop(message: Message, args: string[]): Promise<void> {
  if (await isRateLimited(message, "airdrop")) return;

  const amountStr = args[0];
  const tokenRaw = args[1];
  // Smart parse: detect which of args[2]/args[3] is slots (number) vs chain (string)
  let slotsStr: string | undefined;
  let chainArg: string | undefined;
  if (args.length >= 4) {
    const thirdIsNum = !isNaN(parseInt(args[2], 10));
    slotsStr = thirdIsNum ? args[2] : args[3];
    chainArg = thirdIsNum ? args[3] : args[2];
  } else {
    slotsStr = args[2];
    chainArg = undefined;
  }

  if (!amountStr || !tokenRaw || !slotsStr) {
    await message.reply(
      v2(errorCard(`Usage: \`${COMMAND_HELP.airdrop.usage}\``)),
    );
    return;
  }

  if (!message.guild) {
    await message.reply(
      v2(errorCard("This command can only be used in servers")),
    );
    return;
  }

  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) {
    await message.reply(v2(errorCard("Invalid amount")));
    return;
  }

  const slots = parseInt(slotsStr, 10);
  if (isNaN(slots) || slots < 1 || slots > LIMITS.maxAirdropSlots) {
    await message.reply(
      v2(errorCard(`Slots must be between 1 and ${LIMITS.maxAirdropSlots}`)),
    );
    return;
  }

  const tokenSymbol = tokenRaw.toUpperCase();
  const chainId = chainArg?.toLowerCase() || "ethereum";

  if (!CHAIN_IDS.includes(chainId)) {
    await message.reply(
      v2(
        errorCard(
          `Unknown chain \`${chainId}\`. Valid: ${CHAIN_IDS.join(", ")}`,
        ),
      ),
    );
    return;
  }

  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const chain = getChain(chainId);

  let token = "native";
  let decimals = chain.nativeDecimals;
  if (tokenSymbol !== chain.nativeToken) {
    const tokenInfo = findToken(tokenSymbol, chainId);
    if (!tokenInfo) {
      await message.reply(
        v2(errorCard(`Token ${tokenSymbol} not found on ${chain.name}`)),
      );
      return;
    }
    token = tokenInfo.contractAddress;
    decimals = tokenInfo.decimals;
  }

  const rawAmount = parseTokenAmount(amountStr, decimals).toString();
  const result = await createAirdrop(
    message.author.id,
    message.guild.id,
    message.channel.id,
    rawAmount,
    tokenSymbol,
    chainId,
    token,
    slots,
    isTestnet,
  );

  if (!result.success) {
    await message.reply(v2(errorCard(result.error!)));
    return;
  }

  recordUsage(message.author.id, "airdrop");

  const expiresAt = new Date(
    Date.now() + LIMITS.airdropExpiryMinutes * 60 * 1000,
  );

  const sentMsg = await message.reply(
    v2(
      airdropCard({
        creatorTag: message.author.displayName,
        totalAmount: result.totalAmount,
        perClaim: result.perClaim,
        decimals,
        tokenSymbol,
        maxClaims: result.maxClaims,
        currentClaims: 0,
        chainId,
        isTestnet,
        expiresAt,
      }).addActionRow(airdropClaimButton(result.airdropId!)),
    ),
  );

  await airdropRepo.updateAirdropMessage(result.airdropId!, sentMsg.id);

  // Log to guild channel
  logToChannel(message.guild?.id, [
    brandCard()
      .setColor(COLORS.warning)
      .setTitle("Airdrop started")
      .setDescription(
        `<@${message.author.id}> started an airdrop of **${formatTokenAmount(result.totalAmount, decimals)} ${tokenSymbol}** on ${chain.name}`,
      )
      .addFields({ label: "Slots", value: `${result.maxClaims}` })
      .setFooter(`${BRAND.name} | ${chain.name} | ${networkName(isTestnet)}`),
  ]).catch(() => {});

  const collector = sentMsg.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: LIMITS.airdropExpiryMinutes * 60 * 1000,
  });

  collector.on("collect", async (btnInteraction: ButtonInteraction) => {
    if (!btnInteraction.customId.startsWith("airdrop_claim:")) return;
    await btnInteraction.deferReply({ flags: MessageFlags.Ephemeral });

    const claimResult = await claimAirdrop(
      result.airdropId!,
      btnInteraction.user.id,
      isTestnet,
    );

    if (!claimResult.success) {
      await btnInteraction.editReply(v2(errorCard(claimResult.error!)));
      return;
    }

    const claimedFormatted = formatTokenAmount(claimResult.amount!, decimals);
    await btnInteraction.editReply(
      v2Edit(
        successCard(
          "Airdrop claimed",
          `You received **${claimedFormatted} ${tokenSymbol}** on **${chain.name}**.`,
        ),
      ),
    );

    // DM the claimer if they have notifications on
    dmUserIfEnabled(btnInteraction.user.id, [
      brandCard()
        .setColor(COLORS.success)
        .setTitle("Airdrop claimed")
        .setDescription(
          `You claimed **${claimedFormatted} ${tokenSymbol}** from an airdrop by **${message.author.displayName}** on **${chain.name}**`,
        )
        .setFooter(
          `Use ${PREFIX}balance to check your balance | ${BRAND.name}`,
        ),
    ]).catch(() => {});

    // Update the airdrop card with new claim count
    const airdrop = await airdropRepo.getAirdrop(result.airdropId!);
    if (airdrop) {
      const claimCount = airdrop.claims.length;
      const refreshed = airdropCard({
        creatorTag: message.author.displayName,
        totalAmount: result.totalAmount,
        perClaim: result.perClaim,
        decimals,
        tokenSymbol,
        maxClaims: result.maxClaims,
        currentClaims: claimCount,
        chainId,
        isTestnet,
        expiresAt,
        closed: claimCount >= result.maxClaims,
      });

      if (claimCount < result.maxClaims) {
        refreshed.addActionRow(airdropClaimButton(result.airdropId!));
      }

      await sentMsg.edit(v2Edit(refreshed)).catch(() => {});
    }
  });

  collector.on("end", async () => {
    const finalAirdrop = await airdropRepo
      .getAirdrop(result.airdropId!)
      .catch(() => null);
    const claimCount = finalAirdrop?.claims.length ?? 0;

    const closedCard = airdropCard({
      creatorTag: message.author.displayName,
      totalAmount: result.totalAmount,
      perClaim: result.perClaim,
      decimals,
      tokenSymbol,
      maxClaims: result.maxClaims,
      currentClaims: claimCount,
      chainId,
      isTestnet,
      expiresAt,
      closed: true,
    });

    await sentMsg.edit(v2Edit(closedCard)).catch(() => {});
  });
}

// ---------------------------------------------------------------------------
// LEADERBOARD
// ---------------------------------------------------------------------------

async function handleLeaderboard(
  message: Message,
  args: string[],
): Promise<void> {
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  // Parse args: optional token symbol, optional "tips" mode
  // e.g. $leaderboard | $leaderboard tips | $leaderboard eth | $leaderboard eth tips
  const KNOWN_TOKENS = new Set([
    "ETH",
    "SOL",
    "AVAX",
    "POL",
    "MATIC",
    "ARB",
    "OP",
    "USDC",
    "USDT",
    "DAI",
    "LINK",
    "WETH",
    "BTC",
  ]);
  let tokenFilter: string | null = null;
  let tipsMode = false;
  let limit = 10;

  for (const arg of args) {
    const upper = arg.toUpperCase();
    if (upper === "TIPS") {
      tipsMode = true;
      continue;
    }
    if (KNOWN_TOKENS.has(upper)) {
      tokenFilter = upper;
      continue;
    }
    const parsed = parseInt(arg, 10);
    if (!isNaN(parsed) && parsed > 0) {
      limit = Math.min(parsed, 25);
      continue;
    }
  }

  let entries = tipsMode
    ? await getLeaderboardTips(isTestnet, tokenFilter, limit * 3)
    : await getLeaderboardUSD(isTestnet, tokenFilter, limit * 3);

  // Filter by guild membership context
  if (message.guild) {
    // In a server: only show members currently in this guild
    const guild = message.guild;
    const filtered = [];
    for (const e of entries) {
      try {
        await guild.members.fetch(e.discordId);
        filtered.push(e);
      } catch {
        // not in this guild
      }
      if (filtered.length >= limit) break;
    }
    entries = filtered;
  } else if (activeClient) {
    // In DMs: only show users who share at least one guild with the caller
    const mutualGuildIds = activeClient.guilds.cache
      .filter((g) => g.members.cache.has(message.author.id))
      .map((g) => g.id);
    const filtered = [];
    for (const e of entries) {
      const isMutual = mutualGuildIds.some((gId) => {
        const g = activeClient!.guilds.cache.get(gId);
        return g?.members.cache.has(e.discordId);
      });
      if (isMutual) filtered.push(e);
      if (filtered.length >= limit) break;
    }
    entries = filtered;
  } else {
    entries = entries.slice(0, limit);
  }

  // Re-rank after filtering
  entries = entries.map((e, i) => ({ ...e, rank: i + 1 }));

  const filterLabel = tokenFilter ? `${tokenFilter} only` : "all tokens";
  const modeLabel = tipsMode ? "tip count" : "USD sent";
  const subtitle = `${filterLabel} | sorted by ${modeLabel}`;

  const lines = entries.map((e) => {
    const rank = `**#${e.rank}**`;
    if (tipsMode) {
      return `${rank} <@${e.discordId}> | **${e.totalTips}** tips | ${e.totalAmount}`;
    }
    return `${rank} <@${e.discordId}> | **${e.totalAmount}** | ${e.totalTips} tips`;
  });

  await message.reply(v2(leaderboardCard({ lines, subtitle, isTestnet })));
}

// ---------------------------------------------------------------------------
// CRYPLY overview
// ---------------------------------------------------------------------------

async function handleCryply(message: Message): Promise<void> {
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  // Fetch stats
  const { prisma } = await import("../../database/client.js");
  const [userCount, walletCount, mainnetTxns, testnetTxns] = await Promise.all([
    prisma.user.count(),
    prisma.wallet.count(),
    prisma.transaction.count({
      where: { isTestnet: false, status: "completed" },
    }),
    prisma.transaction.count({
      where: { isTestnet: true, status: "completed" },
    }),
  ]);

  await message.reply(
    v2(
      brandCard()
        .setTitle(BRAND.name)
        .setDescription(
          `Instant crypto tipping across 8 chains.\n\n` +
            `**Your network:** ${networkName(isTestnet)}\n` +
            `Use \`${PREFIX}network mainnet\` or \`${PREFIX}network testnet\` to switch.`,
        )
        .addFields(
          { label: "Users", value: `**${userCount.toLocaleString()}**` },
          { label: "Wallets", value: `**${walletCount.toLocaleString()}**` },
          {
            label: "Transactions",
            value: `**${(mainnetTxns + testnetTxns).toLocaleString()}**`,
          },
          {
            label: "Chains",
            value:
              "Ethereum | Polygon | Arbitrum | Optimism | Base | zkSync | Avalanche | Solana",
          },
        )
        .setFooter(`${BRAND.name} | use ${PREFIX}help for all commands`),
      cryplyMenuRow1(),
      cryplyMenuRow2(),
    ),
  );
}

// ---------------------------------------------------------------------------
// CONFIG overview
// ---------------------------------------------------------------------------

async function handleConfig(message: Message): Promise<void> {
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  const dmEnabled = await userRepo.isDmEnabled(message.author.id);

  await message.reply(
    v2(
      settingsCard({
        network: networkName(isTestnet),
        dmEnabled,
        userId: message.author.id,
        prefix: PREFIX,
      }),
    ),
  );
}

// ---------------------------------------------------------------------------
// NOTIFICATIONS — opt-in/out for DMs
// ---------------------------------------------------------------------------

async function handleNotifications(
  message: Message,
  args: string[],
): Promise<void> {
  const mode = args[0]?.toLowerCase();

  if (!mode) {
    const enabled = await userRepo.isDmEnabled(message.author.id);
    await message.reply(
      v2(
        brandCard()
          .setTitle("DM notifications")
          .setDescription(
            `DM notifications are currently **${enabled ? "on" : "off"}**.\n` +
              `Use \`${PREFIX}notifications on\` or \`${PREFIX}notifications off\` to change this.`,
          ),
      ),
    );
    return;
  }

  if (mode !== "on" && mode !== "off") {
    await message.reply(v2(errorCard("Use `on` or `off`")));
    return;
  }

  const enabled = mode === "on";
  await userRepo.setDmEnabled(message.author.id, enabled);

  await message.reply(
    v2(
      successCard(
        "Notifications updated",
        enabled
          ? "DM notifications are now **on**. You will be notified when you receive tips, rain, airdrops, and deposits."
          : "DM notifications are now **off**. You will no longer receive DM alerts.",
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// PRIVATE KEY — export wallet private key (DM only, CONFIRM required)
// ---------------------------------------------------------------------------

async function handlePrivateKey(
  message: Message,
  args: string[],
): Promise<void> {
  if (await isRateLimited(message, "privatekey")) return;

  // Must be used in DMs
  if (message.guild) {
    await message.reply(
      v2(
        warnCard(
          "Private key export",
          "For your security, this command can only be used in DMs.\nSend me a DM and try again.",
        ),
      ),
    );
    return;
  }

  const chainArg = args[0]?.toLowerCase();
  if (!chainArg || !CHAIN_IDS.includes(chainArg)) {
    await message.reply(
      v2(
        errorCard(
          `Specify a valid chain.\nUsage: \`${COMMAND_HELP.privatekey.usage}\`\nValid chains: ${CHAIN_IDS.join(", ")}`,
        ),
      ),
    );
    return;
  }

  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";
  const chain = getChain(chainArg);

  // Confirmation step
  await message.reply(
    v2(
      brandCard()
        .setColor(COLORS.danger)
        .setTitle("Confirm private key export")
        .setDescription(
          `You are about to export your **${chain.name}** private key.\n\n` +
            `**Never share your private key with anyone.**\n` +
            `Anyone with your private key has full control of your wallet.\n\n` +
            `Type \`CONFIRM\` within 60 seconds to proceed.`,
        ),
    ),
  );

  // Wait for CONFIRM message
  let confirmed = false;
  if (
    message.channel.isTextBased() &&
    !message.channel.isThread() &&
    "awaitMessages" in message.channel
  ) {
    try {
      const collected = await (
        message.channel as import("discord.js").DMChannel
      ).awaitMessages({
        filter: (m: import("discord.js").Message) =>
          m.author.id === message.author.id && m.content === "CONFIRM",
        max: 1,
        time: 60_000,
        errors: ["time"],
      });
      confirmed = collected.size > 0;
    } catch {
      confirmed = false;
    }
  }

  if (!confirmed) {
    await message.reply(
      v2(errorCard("Timed out or no confirmation received. Export cancelled.")),
    );
    return;
  }

  const wallet = await getWalletForChainByDiscordId(
    message.author.id,
    chainArg,
    isTestnet,
  );
  if (!wallet) {
    await message.reply(
      v2(
        errorCard(
          `No ${chain.name} wallet found. Use \`${PREFIX}deposit ${chainArg}\` to create one.`,
        ),
      ),
    );
    return;
  }

  const pk = getPrivateKey(wallet.encryptedKey);

  recordUsage(message.author.id, "privatekey");
  logSecurityEvent({
    type: "PRIVATE_KEY_EXPORT",
    discordId: message.author.id,
    chainId: chainArg,
    isTestnet,
    extra: { network: isTestnet ? "testnet" : "mainnet" },
  });

  await message.reply(
    v2(
      new Card()
        .setColor(COLORS.danger)
        .setAuthor(`${BRAND.name} | security`)
        .setTitle(`${chain.name} private key`)
        .addFields(
          { label: "Private key", value: `\`\`\`\n${pk}\n\`\`\`` },
          {
            label: "Warning",
            value: `**Delete this message after saving your key.** ${BRAND.supportNote}`,
          },
        )
        .setFooter(`Keep this secret | ${BRAND.name}`),
    ),
  );
}

// Helper used by handlePrivateKey
async function getWalletForChainByDiscordId(
  discordId: string,
  chainId: string,
  isTestnet: boolean,
) {
  const user = await userRepo.getUser(discordId);
  if (!user) return null;
  const { prisma } = await import("../../database/client.js");
  return prisma.wallet.findUnique({
    where: {
      userId_chain_isTestnet: { userId: user.id, chain: chainId, isTestnet },
    },
  });
}
