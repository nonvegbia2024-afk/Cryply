import {
  getChain,
  getExplorerAddressUrl,
  getExplorerTxUrl,
} from "../../blockchain/chains.js";
import { BRAND, COLORS } from "../../utils/constants.js";
import { getTokensForChain } from "../../blockchain/tokens.js";
import type { HelpCategory } from "../help-content.js";
import { formatTokenAmount, truncateAddress } from "../../utils/format.js";
import { Card, networkLabel, progressBar } from "./ui.js";

/**
 * Cryply domain cards — every user-facing surface is one of these.
 * Components V2 only: no embeds, no unicode emoji.
 */

// ---------------------------------------------------------------------------
// Base cards
// ---------------------------------------------------------------------------

export function brandCard(): Card {
  return new Card().setColor(COLORS.brand);
}

export function chainCard(chainId: string): Card {
  const chain = getChain(chainId);
  return new Card()
    .setColor(chain.color)
    .setAuthor(`${BRAND.name} | ${chain.name}`)
    .setFooter(`${BRAND.name} | ${chain.name}`);
}

export function errorCard(message: string, title = "Error"): Card {
  return new Card()
    .setColor(COLORS.danger)
    .setTitle(title)
    .setDescription(message);
}

export function successCard(title: string, message: string): Card {
  return new Card()
    .setColor(COLORS.success)
    .setTitle(title)
    .setDescription(message);
}

export function warnCard(title: string, message: string): Card {
  return new Card()
    .setColor(COLORS.warning)
    .setTitle(title)
    .setDescription(message);
}

export function infoCard(title: string, message: string): Card {
  return new Card()
    .setColor(COLORS.info)
    .setTitle(title)
    .setDescription(message);
}

/** Compact single-line acknowledgement. */
export function noticeCard(
  message: string,
  color: number = COLORS.neutral,
): Card {
  return new Card().setColor(color).setDescription(message);
}

// ---------------------------------------------------------------------------
// Tipping
// ---------------------------------------------------------------------------

export function tipCard(params: {
  senderTag: string;
  receiverTag: string;
  amount: string;
  decimals: number;
  tokenSymbol: string;
  chainId: string;
  isTestnet: boolean;
  footer?: string;
}): Card {
  const chain = getChain(params.chainId);
  const formatted = formatTokenAmount(params.amount, params.decimals);

  return chainCard(params.chainId)
    .setTitle("Tip sent")
    .setDescription(`**${params.senderTag}** tipped **${params.receiverTag}**`)
    .addFields(
      { label: "Amount", value: `\`${formatted} ${params.tokenSymbol}\`` },
      { label: "Chain", value: chain.name },
      { label: "Network", value: networkLabel(params.isTestnet) },
    )
    .setFooter(
      params.footer ??
        `${BRAND.name} | ${chain.name} | ${networkLabel(params.isTestnet)}`,
    );
}

export function rainCard(params: {
  senderTag: string;
  totalAmount: string;
  perUser: string;
  decimals: number;
  tokenSymbol: string;
  recipients: number;
  chainId: string;
  isTestnet: boolean;
}): Card {
  const chain = getChain(params.chainId);
  const total = formatTokenAmount(params.totalAmount, params.decimals);
  const perUser = formatTokenAmount(params.perUser, params.decimals);

  return chainCard(params.chainId)
    .setTitle("Rain")
    .setDescription(
      `**${params.senderTag}** rained on **${params.recipients}** members`,
    )
    .addFields(
      { label: "Total", value: `\`${total} ${params.tokenSymbol}\`` },
      { label: "Per member", value: `\`${perUser} ${params.tokenSymbol}\`` },
      { label: "Recipients", value: `${params.recipients}` },
      { label: "Chain", value: chain.name },
      { label: "Network", value: networkLabel(params.isTestnet) },
    )
    .setFooter(
      `${BRAND.name} | ${chain.name} | ${networkLabel(params.isTestnet)}`,
    );
}

export function airdropCard(params: {
  creatorTag: string;
  totalAmount: string;
  perClaim: string;
  decimals: number;
  tokenSymbol: string;
  maxClaims: number;
  currentClaims: number;
  chainId: string;
  isTestnet: boolean;
  expiresAt: Date;
  closed?: boolean;
}): Card {
  const chain = getChain(params.chainId);
  const total = formatTokenAmount(params.totalAmount, params.decimals);
  const perClaim = formatTokenAmount(params.perClaim, params.decimals);
  const remaining = Math.max(0, params.maxClaims - params.currentClaims);

  return chainCard(params.chainId)
    .setTitle(params.closed ? "Airdrop closed" : "Airdrop open")
    .setDescription(
      `**${params.creatorTag}** dropped **${total} ${params.tokenSymbol}**\n` +
        `${progressBar(params.currentClaims, params.maxClaims)} claimed | ` +
        `**${remaining}** slots left`,
    )
    .addFields(
      { label: "Per claim", value: `\`${perClaim} ${params.tokenSymbol}\`` },
      {
        label: "Expires",
        value: `<t:${Math.floor(params.expiresAt.getTime() / 1000)}:R>`,
      },
      { label: "Chain", value: chain.name },
      { label: "Network", value: networkLabel(params.isTestnet) },
    )
    .setFooter(`${BRAND.name} | ${chain.name} | first come, first served`);
}

// ---------------------------------------------------------------------------
// Wallets
// ---------------------------------------------------------------------------

export function walletCard(params: {
  chain: string;
  address: string;
  isTestnet: boolean;
  description?: string;
}): Card {
  const chain = getChain(params.chain);
  const explorerUrl = getExplorerAddressUrl(
    params.chain,
    params.address,
    params.isTestnet,
  );

  const fields = [
    { label: "Address", value: `\`\`\`\n${params.address}\n\`\`\`` },
    { label: "Network", value: networkLabel(params.isTestnet) },
  ];
  if (explorerUrl) {
    fields.push({
      label: "Explorer",
      value: `[View on explorer](${explorerUrl})`,
    });
  }

  // One address receives both the native coin and every supported token.
  const tokens = getTokensForChain(params.chain).map((token) => token.symbol);
  if (tokens.length > 0) {
    fields.push({
      label: "Tokens accepted here",
      value: `${chain.nativeToken}, ${tokens.join(", ")}`,
    });
  }

  return chainCard(params.chain)
    .setTitle(`${chain.name} wallet`)
    .setDescription(params.description ?? "Receive funds on this chain.")
    .addFields(...fields)
    .setFooter(
      `${BRAND.name} | ${chain.nativeToken} | ${networkLabel(params.isTestnet)}`,
    );
}

export function walletsCard(params: {
  wallets: Array<{ chain: string; address: string }>;
  isTestnet: boolean;
}): Card {
  const card = brandCard()
    .setTitle("Your wallets")
    .setDescription(
      `One address per chain | **${networkLabel(params.isTestnet)}**\n` +
        "Use `wallet deposit` or `deposit <chain>` to fund a wallet.",
    );

  if (params.wallets.length === 0) {
    card.addFields({ label: "Empty", value: "No wallets created yet." });
  } else {
    card.addFields(
      ...params.wallets.map((wallet) => ({
        label: getChain(wallet.chain).name,
        value: `\`${wallet.address}\``,
      })),
    );
  }

  return card.setFooter(`${BRAND.name} | ${networkLabel(params.isTestnet)}`);
}

export function depositCard(params: {
  chain: string;
  address: string;
  isTestnet: boolean;
}): Card {
  const chain = getChain(params.chain);
  const explorerUrl = getExplorerAddressUrl(
    params.chain,
    params.address,
    params.isTestnet,
  );

  const fields = [
    {
      label: `${chain.name} address`,
      value: `\`\`\`\n${params.address}\n\`\`\``,
    },
    { label: "Network", value: networkLabel(params.isTestnet) },
  ];
  if (explorerUrl) {
    fields.push({
      label: "Explorer",
      value: `[View on explorer](${explorerUrl})`,
    });
  }

  // One address receives both the native coin and every supported token.
  const tokens = getTokensForChain(params.chain).map((token) => token.symbol);
  if (tokens.length > 0) {
    fields.push({
      label: "Tokens accepted here",
      value: `${chain.nativeToken}, ${tokens.join(", ")}`,
    });
  }

  return chainCard(params.chain)
    .setTitle("Deposit")
    .setDescription(
      `Send **${chain.nativeToken}** or any supported token on **${chain.name}** to the address below. ` +
        "Your balance updates after the network confirms it.",
    )
    .addFields(...fields)
    .setFooter(
      `Only send ${chain.name} assets to this address | ${BRAND.name}`,
    );
}

export function balanceCard(params: {
  chainId: string;
  balances: Array<{ symbol: string; amount: string; decimals: number }>;
  isTestnet: boolean;
}): Card {
  const chain = getChain(params.chainId);
  const card = chainCard(params.chainId)
    .setTitle(`${chain.name} balance`)
    .addFields({ label: "Network", value: networkLabel(params.isTestnet) });

  if (params.balances.length === 0) {
    card.addFields({
      label: "Balances",
      value: "No assets on this chain yet.",
    });
  } else {
    card.addFields(
      ...params.balances.map((balance) => ({
        label: balance.symbol,
        value: `\`${formatTokenAmount(balance.amount, balance.decimals)}\``,
      })),
    );
  }

  return card.setFooter(
    `${BRAND.name} | ${chain.name} | ${networkLabel(params.isTestnet)}`,
  );
}

export function balancesCard(params: {
  balances: Array<{
    chainId: string;
    amount: string;
    decimals: number;
    symbol: string;
  }>;
  isTestnet: boolean;
}): Card {
  const card = brandCard()
    .setTitle("Balances")
    .setDescription(
      `Internal balances across all chains | **${networkLabel(params.isTestnet)}**`,
    );

  if (params.balances.length === 0) {
    card.addFields({
      label: "No balances yet",
      value: "Use `wallet deposit` or `deposit <chain>` to get started.",
    });
  } else {
    card.addFields(
      ...params.balances.map((balance) => ({
        label: getChain(balance.chainId).name,
        value: `\`${formatTokenAmount(balance.amount, balance.decimals)} ${balance.symbol}\``,
      })),
    );
  }

  return card.setFooter(`${BRAND.name} | ${networkLabel(params.isTestnet)}`);
}

export function withdrawCard(params: {
  chainId: string;
  txHash: string;
  amount: string;
  decimals: number;
  tokenSymbol: string;
  toAddress: string;
  isTestnet: boolean;
}): Card {
  const chain = getChain(params.chainId);
  const txUrl = getExplorerTxUrl(
    params.chainId,
    params.txHash,
    params.isTestnet,
  );
  const formatted = formatTokenAmount(params.amount, params.decimals);

  return chainCard(params.chainId)
    .setTitle("Withdrawal sent")
    .setDescription(
      `**${formatted} ${params.tokenSymbol}** broadcast on **${chain.name}**`,
    )
    .addFields(
      { label: "Amount", value: `\`${formatted} ${params.tokenSymbol}\`` },
      { label: "To", value: `\`${truncateAddress(params.toAddress)}\`` },
      { label: "Network", value: networkLabel(params.isTestnet) },
      {
        label: "Transaction",
        value: `[View on explorer](${txUrl})\n\`\`\`\n${params.txHash}\n\`\`\``,
      },
    )
    .setFooter(
      `${BRAND.name} | ${chain.name} | ${networkLabel(params.isTestnet)}`,
    );
}

// ---------------------------------------------------------------------------
// Ledgers
// ---------------------------------------------------------------------------

export function historyCard(params: {
  lines: string[];
  page: number;
  totalPages: number;
  isTestnet: boolean;
  filter?: string;
}): Card {
  const card = brandCard()
    .setTitle("Transaction history")
    .setDescription(
      params.lines.length > 0
        ? params.lines.join("\n")
        : "No transactions found.",
    );

  return card
    .addFields(
      {
        label: "Filter",
        value: params.filter ? params.filter : "All activity",
      },
      {
        label: "Page",
        value: `${params.page} of ${Math.max(1, params.totalPages)}`,
      },
      { label: "Network", value: networkLabel(params.isTestnet) },
    )
    .setFooter(`${BRAND.name} | ${networkLabel(params.isTestnet)}`);
}

export function leaderboardCard(params: {
  lines: string[];
  subtitle: string;
  isTestnet: boolean;
}): Card {
  return brandCard()
    .setTitle("Top tippers")
    .setDescription(
      params.lines.length > 0
        ? params.lines.join("\n")
        : "No tips recorded yet. Be the first.",
    )
    .setFooter(
      `${BRAND.name} | ${params.subtitle} | ${networkLabel(params.isTestnet)}`,
    );
}

export function priceCard(params: {
  symbol: string;
  price: number;
  change24h: number;
}): Card {
  const up = params.change24h >= 0;
  const change = `${up ? "+" : ""}${params.change24h.toFixed(2)}%`;

  return brandCard()
    .setColor(up ? COLORS.success : COLORS.danger)
    .setTitle(`${params.symbol} price`)
    .addFields(
      {
        label: "Price",
        value: `$${params.price.toLocaleString("en-US", { maximumFractionDigits: 6 })}`,
      },
      { label: "24h change", value: change },
    )
    .setFooter(`${BRAND.name} | powered by CoinGecko`);
}

export function pricesCard(params: {
  rows: Array<{ symbol: string; price: string; change: string }>;
}): Card {
  const card = brandCard().setTitle("Prices");

  if (params.rows.length === 0) {
    card.setDescription("No price data available right now.");
  } else {
    card.addFields(
      ...params.rows.map((row) => ({
        label: row.symbol,
        value: `${row.price} | ${row.change}`,
      })),
    );
  }

  return card.setFooter(`${BRAND.name} | powered by CoinGecko`);
}

// ---------------------------------------------------------------------------
// Settings, help & stats
// ---------------------------------------------------------------------------

export function networkCard(params: { mode: "mainnet" | "testnet" }): Card {
  return brandCard()
    .setTitle("Network")
    .setDescription(`You are currently using **${params.mode}** endpoints.`)
    .addFields(
      { label: "Mode", value: params.mode },
      { label: "Switch", value: "`network mainnet` or `network testnet`" },
    )
    .setFooter(BRAND.name);
}

export function settingsCard(params: {
  network: string;
  dmEnabled: boolean;
  userId: string;
  prefix: string;
}): Card {
  return brandCard()
    .setTitle("Your settings")
    .addFields(
      { label: "Network", value: params.network },
      { label: "DM notifications", value: params.dmEnabled ? "On" : "Off" },
      { label: "User ID", value: `\`${params.userId}\`` },
      {
        label: "Commands",
        value:
          `\`${params.prefix}network mainnet|testnet\` - switch network\n` +
          `\`${params.prefix}notifications on|off\` - toggle DM notifications\n` +
          `\`${params.prefix}privatekey <chain>\` - export a private key`,
      },
    )
    .setFooter(BRAND.name);
}

export function commandHelpCard(params: {
  name: string;
  usage: string;
  description: string;
}): Card {
  return brandCard()
    .setTitle(params.name)
    .addFields(
      { label: "Usage", value: params.usage },
      { label: "Description", value: params.description },
    )
    .setFooter(`${BRAND.name} | works as a slash command and with the prefix`);
}

/** Help detail page for one command, rendered from the command registry. */
export function helpCommandCard(params: {
  name: string;
  description: string;
  usage?: string;
}): Card {
  const fields: Array<{ label: string; value: string }> = [
    { label: "Description", value: params.description },
  ];

  if (params.usage) {
    fields.push({ label: "Usage", value: params.usage });
  }

  return brandCard()
    .setTitle(params.name)
    .setDescription("Pick another command or category from the menus below.")
    .addFields(...fields)
    .setFooter(
      `${BRAND.name} | works as a slash command and with the prefix command`,
    );
}

/** Plain overview card used by the prefix help (no dropdowns in messages). */
export function helpOverviewCard(params: {
  fields: Array<{ label: string; value: string }>;
  chains: Array<{ name: string; nativeToken: string }>;
}): Card {
  return brandCard()
    .setTitle(BRAND.name)
    .setDescription(
      `${BRAND.tagline} Crypto tipping across **${params.chains.length} chains**. ` +
        "Balances stay off-chain until you withdraw.",
    )
    .addFields(
      ...params.fields,
      {
        label: "How to run them",
        value:
          "Type any command as a slash command, or as a message starting with the bot prefix.",
      },
      {
        label: "Supported chains",
        value: params.chains
          .map((chain) => `${chain.name} (${chain.nativeToken})`)
          .join("  |  "),
      },
    )
    .setFooter(`${BRAND.name} | ${BRAND.tagline}`);
}

/** Help page rendered from a dropdown category. */
export function helpCategoryCard(params: {
  category: HelpCategory;
  chains: Array<{ name: string; nativeToken: string }>;
}): Card {
  const card = brandCard()
    .setTitle(params.category.title)
    .setDescription(params.category.description)
    .addFields(...params.category.fields);

  if (params.category.id === "overview") {
    card.addFields({
      label: "Supported chains",
      value: params.chains
        .map((chain) => `${chain.name} (${chain.nativeToken})`)
        .join("  |  "),
    });
  }

  return card.setFooter(`${BRAND.name} | ${BRAND.tagline}`);
}

export function statsCard(params: {
  title?: string;
  fields: Array<{ label: string; value: string }>;
  footer?: string;
}): Card {
  return brandCard()
    .setTitle(params.title ?? "Stats")
    .addFields(...params.fields)
    .setFooter(params.footer ?? BRAND.name);
}

// ---------------------------------------------------------------------------
// Notifications (DM + log channel)
// ---------------------------------------------------------------------------

export function depositNoticeCard(params: {
  formatted: string;
  tokenSymbol: string;
  chainId: string;
  txUrl: string;
  isTestnet: boolean;
  forUser: boolean;
}): Card {
  const chain = getChain(params.chainId);
  return chainCard(params.chainId)
    .setColor(COLORS.success)
    .setTitle(params.forUser ? "Deposit confirmed" : "Deposit received")
    .setDescription(
      params.forUser
        ? `Your **${params.formatted} ${params.tokenSymbol}** landed on **${chain.name}**. Your balance has been updated.`
        : `A deposit of **${params.formatted} ${params.tokenSymbol}** landed on **${chain.name}**.`,
    )
    .addFields(
      {
        label: "Amount",
        value: `\`${params.formatted} ${params.tokenSymbol}\``,
      },
      { label: "Chain", value: chain.name },
      { label: "Network", value: networkLabel(params.isTestnet) },
      { label: "Transaction", value: `[View on explorer](${params.txUrl})` },
    )
    .setFooter(`${BRAND.name} | ${chain.name}`);
}

export function withdrawNoticeCard(params: {
  formatted: string;
  tokenSymbol: string;
  chainId: string;
  toAddress: string;
  txUrl: string;
  isTestnet: boolean;
  forUser: boolean;
}): Card {
  const chain = getChain(params.chainId);
  return chainCard(params.chainId)
    .setColor(COLORS.warning)
    .setTitle(params.forUser ? "Withdrawal confirmed" : "Withdrawal sent")
    .setDescription(
      params.forUser
        ? `**${params.formatted} ${params.tokenSymbol}** was sent on **${chain.name}**.`
        : `A withdrawal of **${params.formatted} ${params.tokenSymbol}** was sent on **${chain.name}**.`,
    )
    .addFields(
      {
        label: "Amount",
        value: `\`${params.formatted} ${params.tokenSymbol}\``,
      },
      { label: "To", value: `\`${truncateAddress(params.toAddress)}\`` },
      { label: "Network", value: networkLabel(params.isTestnet) },
      { label: "Transaction", value: `[View on explorer](${params.txUrl})` },
    )
    .setFooter(`${BRAND.name} | ${chain.name}`);
}

export function securityCard(params: {
  title: string;
  color: number;
  fields: Array<{ label: string; value: string }>;
}): Card {
  return new Card()
    .setColor(params.color)
    .setAuthor(`${BRAND.name} | security`)
    .setTitle(params.title)
    .addFields(...params.fields)
    .setTimestamp()
    .setFooter(BRAND.name);
}

// ---------------------------------------------------------------------------
// Tools: convert, gas, invite
// ---------------------------------------------------------------------------

export function convertCard(params: {
  amount: string;
  from: string;
  to: string;
  result: string;
  rate: string;
}): Card {
  return brandCard()
    .setTitle("Conversion")
    .setDescription(
      `**${params.amount} ${params.from}** = **${params.result} ${params.to}**`,
    )
    .addFields(
      { label: "Rate", value: params.rate },
      { label: "Source", value: "CoinGecko spot price" },
    )
    .setFooter(`${BRAND.name} | quotes refresh every minute`);
}

export function gasCard(params: {
  rows: Array<{ chain: string; fee: string; note: string }>;
  isTestnet: boolean;
}): Card {
  const card = brandCard()
    .setTitle("Network fees")
    .setDescription(
      `Current cost of a simple transfer per chain on **${networkLabel(params.isTestnet)}**. ` +
        "Fees move with network demand.",
    );

  if (params.rows.length === 0) {
    card.addFields({ label: "Unavailable", value: "No fee data right now." });
  } else {
    card.addFields(
      ...params.rows.map((row) => ({
        label: row.chain,
        value: `${row.fee} | ${row.note}`,
      })),
    );
  }

  return card.setFooter(`${BRAND.name} | estimates only`);
}

export function inviteCard(params: { url: string; permissions: string }): Card {
  return brandCard()
    .setTitle("Add Cryply to your server")
    .setDescription(
      "Tip, rain, airdrop, and self-custodial wallets with BTC, LTC, ETH, SOL, TRX, POL, USDT and more.",
    )
    .addFields(
      { label: "Invite", value: `[Add Cryply](${params.url})` },
      { label: "Permissions", value: params.permissions },
    )
    .setFooter(`${BRAND.name} | no unicode emoji, ever`);
}
