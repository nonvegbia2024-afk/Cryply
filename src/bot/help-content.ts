/**
 * Help content.
 *
 * Rules for everything in here:
 *  - Never print a `/` or `$` command prefix. Commands are named plainly
 *    ("tip", "deposit") and the copy explains that they work both as a slash
 *    command and with the bot prefix.
 *  - Every command the bot registers must show up somewhere. Categories list
 *    command names; anything not listed lands in the "More" category
 *    automatically, so a new command can never be invisible.
 *  - Owner commands are never listed for non-owners.
 */

export interface HelpField {
  label: string;
  value: string;
}

export interface HelpCategory {
  id: string;
  label: string;
  summary: string;
  title: string;
  description: string;
  fields: HelpField[];
  commands: string[];
  ownerOnly?: boolean;
}

/** Minimal shape the registry exposes for a slash command. */
export interface CommandSummary {
  name: string;
  description: string;
}

interface CategoryMeta {
  id: string;
  label: string;
  summary: string;
  title: string;
  description: string;
  commands: string[];
  notes?: HelpField[];
  ownerOnly?: boolean;
}

const CATEGORY_META: CategoryMeta[] = [
  {
    id: "overview",
    label: "Overview",
    summary: "Start here — how Cryply works",
    title: "Cryply",
    description:
      "Tip crypto in Discord without paying gas for every tip. Balances stay off-chain until someone withdraws, which is when a real transaction is signed.",
    commands: [],
    notes: [
      {
        label: "Getting started",
        value:
          "Deposit to fund your balance, then tip freely. Withdraw to an external wallet whenever you want.",
      },
      {
        label: "Stablecoins",
        value:
          "USDT and USDC are supported on 9 chains. Deposit them to the same address as the native coin, tip them like any other balance, and withdraw them back on-chain.",
      },
      {
        label: "How it works",
        value:
          "Tips and rain move your internal balance instantly and cost nothing. Deposits fund that balance, withdrawals move it on-chain and pay a network fee.",
      },
      {
        label: "Two ways to use every command",
        value:
          "Every command works as a slash command, and also as a normal message starting with the bot prefix.",
      },
    ],
  },
  {
    id: "tipping",
    label: "Tipping",
    summary: "Tip, rain and airdrop",
    title: "Tipping",
    description:
      "Send crypto to one person or to a whole channel. Recipients do not need a wallet — one is created for them on first receive.",
    commands: ["tip", "rain", "airdrop"],
  },
  {
    id: "wallet",
    label: "Deposit & withdraw",
    summary: "Fund your balance and cash out",
    title: "Deposit & withdraw",
    description:
      "Every user gets one address per chain. Send funds to that address to top up, and withdraw whenever you want to move funds out.",
    commands: ["deposit", "withdraw", "wallet", "balance"],
    notes: [
      {
        label: "Tokens",
        value:
          "USDT and USDC on Ethereum, Polygon, Arbitrum, Optimism, Base, zkSync, Avalanche, Solana and Tron. DAI on Ethereum, LINK on Ethereum, ARB, OP, WAVAX, WETH. Bitcoin and Litecoin are native only.",
      },
      {
        label: "Tipping tokens",
        value:
          "Any supported token can be tipped, rained or airdropped. Just pass the token name, for example USDT.",
      },
      {
        label: "Confirmation times",
        value:
          "EVM and Tron deposits credit within seconds. Bitcoin and Litecoin credit after one confirmation.",
      },
      {
        label: "Testnet",
        value:
          "Switch with the network command to try everything with free test coins.",
      },
    ],
  },
  {
    id: "market",
    label: "Prices & tools",
    summary: "Prices, conversion and gas",
    title: "Prices & tools",
    description:
      "Live market data and transfer-cost estimates, cached for one minute.",
    commands: ["price", "prices", "convert", "gas"],
  },
  {
    id: "info",
    label: "History & stats",
    summary: "Your activity and bot stats",
    title: "History & stats",
    description:
      "Your past transactions, the tipping leaderboard and bot stats.",
    commands: ["history", "leaderboard", "stats", "invite"],
  },
  {
    id: "settings",
    label: "Settings",
    summary: "Network, notifications, help",
    title: "Settings",
    description: "Preferences are stored per Discord account.",
    commands: ["network", "help", "notifications", "privatekey", "config"],
    notes: [
      {
        label: "Private keys",
        value:
          "Run the privatekey command in a direct message only. Cryply never asks for it and never posts it in a server.",
      },
    ],
  },
];

/** Commands that exist only as prefix commands (no slash equivalent). */
const PREFIX_ONLY: CommandSummary[] = [
  {
    name: "cryply",
    description:
      "Bot overview with quick actions: balance, deposit, tip, help.",
  },
  {
    name: "config",
    description: "Show your current network and notification settings.",
  },
  {
    name: "notifications",
    description: "Turn tip, rain and deposit direct messages on or off.",
  },
  {
    name: "privatekey",
    description: "Export a wallet key for one chain. Direct messages only.",
  },
];

/** Commands that are never listed in help. */
const HIDDEN = new Set(["owner", "admin"]);

const OWNER_CATEGORY_META: CategoryMeta = {
  id: "owner",
  label: "Owner tools",
  summary: "Restricted to bot owners",
  title: "Owner tools",
  description:
    "Only Discord IDs listed in the OWNER_IDS setting can run these. They are hidden from everyone else.",
  commands: ["owner"],
  ownerOnly: true,
};

const EXTRA_CATEGORY_META: CategoryMeta = {
  id: "more",
  label: "More",
  summary: "Everything else",
  title: "More commands",
  description: "Commands that are not grouped into a category yet.",
  commands: [],
};

function categoryCommands(meta: CategoryMeta): string[] {
  return meta.commands;
}

function fieldsFor(
  meta: CategoryMeta,
  lookup: Map<string, CommandSummary>,
): HelpField[] {
  const fields: HelpField[] = [];

  for (const name of categoryCommands(meta)) {
    const command = lookup.get(name);
    if (!command) continue;
    fields.push({ label: command.name, value: command.description });
  }

  if (meta.notes) fields.push(...meta.notes);

  return fields;
}

/**
 * Build the category pages from the live command list, so nothing registered
 * can be missing from help.
 */
export function buildHelpCategories(
  registry: CommandSummary[],
  isOwner: boolean,
): HelpCategory[] {
  const all: CommandSummary[] = [
    ...registry.filter((c) => !HIDDEN.has(c.name)),
    ...PREFIX_ONLY,
  ];

  const lookup = new Map(all.map((c) => [c.name, c]));
  const covered = new Set<string>([
    ...CATEGORY_META.flatMap((meta) => meta.commands),
    ...PREFIX_ONLY.map((c) => c.name),
  ]);

  const categories: HelpCategory[] = CATEGORY_META.map((meta) => ({
    id: meta.id,
    label: meta.label,
    summary: meta.summary,
    title: meta.title,
    description: meta.description,
    fields: fieldsFor(meta, lookup),
    commands: categoryCommands(meta).filter((name) => lookup.has(name)),
  }));

  // A single page with every visible command, so nothing can hide behind a
  // category. Kept right after the overview.
  categories.splice(1, 0, {
    id: "all",
    label: "All commands",
    summary: "Every command in one list",
    title: "All commands",
    description:
      "Everything Cryply can do, grouped by category. Pick a command below for details.",
    fields: all
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ label: c.name, value: c.description })),
    commands: all.map((c) => c.name),
  });

  const leftovers = all
    .filter((c) => !covered.has(c.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (leftovers.length > 0) {
    categories.push({
      id: EXTRA_CATEGORY_META.id,
      label: EXTRA_CATEGORY_META.label,
      summary: EXTRA_CATEGORY_META.summary,
      title: EXTRA_CATEGORY_META.title,
      description: EXTRA_CATEGORY_META.description,
      fields: leftovers.map((c) => ({ label: c.name, value: c.description })),
      commands: leftovers.map((c) => c.name),
    });
  }

  if (isOwner) {
    categories.push({
      id: OWNER_CATEGORY_META.id,
      label: OWNER_CATEGORY_META.label,
      summary: OWNER_CATEGORY_META.summary,
      title: OWNER_CATEGORY_META.title,
      description: OWNER_CATEGORY_META.description,
      fields: [
        {
          label: "owner",
          value:
            "Owner tools: help, stats, ban, unban, balanceof, broadcast and logchannel.",
        },
        {
          label: "ownerhelp",
          value: "Short reminder of every owner subcommand.",
        },
      ],
      commands: OWNER_CATEGORY_META.commands,
      ownerOnly: true,
    });
  }

  return categories;
}

/** Every command name that help can show, in dropdown order. */
export function allHelpCommands(
  registry: CommandSummary[],
  isOwner: boolean,
): CommandSummary[] {
  const categories = buildHelpCategories(registry, isOwner);
  const lookup = new Map<string, CommandSummary>();

  for (const category of categories) {
    for (const name of category.commands) {
      if (lookup.has(name)) continue;
      const found =
        registry.find((c) => c.name === name) ??
        PREFIX_ONLY.find((c) => c.name === name);
      if (found) lookup.set(name, found);
    }
  }

  return [...lookup.values()];
}

export function findCategory(
  categories: HelpCategory[],
  id: string,
): HelpCategory {
  return categories.find((c) => c.id === id) ?? categories[0]!;
}

/** Usage strings shown in help. No command prefix symbols, by design. */
export const COMMAND_USAGE: Record<string, string> = {
  tip: "tip <user> <amount> <token> [chain]",
  rain: "rain <amount> <token> [chain]",
  airdrop: "airdrop <amount> <token> <slots> [chain]",
  deposit: "deposit [chain]",
  withdraw: "withdraw <chain> <address> <amount> <token>",
  wallet: "wallet",
  balance: "balance [chain]",
  history: "history [type] [page]",
  leaderboard: "leaderboard [limit]",
  price: "price <token>",
  prices: "prices [tokens]",
  convert: "convert <amount> <from> <to>",
  gas: "gas",
  network: "network [mainnet|testnet]",
  stats: "stats",
  invite: "invite",
  help: "help [command]",
  notifications: "notifications on|off",
  privatekey: "privatekey <chain>",
  config: "config",
  cryply: "cryply",
  owner: "owner <subcommand>",
};

export function commandUsage(name: string): string | undefined {
  return COMMAND_USAGE[name];
}
