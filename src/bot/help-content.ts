import { PREFIX } from "../utils/constants.js";

export interface HelpCategory {
  id: string;
  /** Short label for the dropdown. */
  label: string;
  /** One line shown under the label in the dropdown. */
  summary: string;
  title: string;
  description: string;
  fields: Array<{ label: string; value: string }>;
  /** Owner categories are only offered to IDs in OWNER_IDS. */
  ownerOnly?: boolean;
}

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: "overview",
    label: "Overview",
    summary: "What Cryply does and where to start",
    title: "Cryply",
    description:
      "Tip crypto instantly. Balances live off-chain and move on-chain only when you withdraw.",
    fields: [
      {
        label: "Start here",
        value:
          "`/deposit` to get your address\n`/balance` to see funds\n`/tip @user 0.01 ETH` to send",
      },
      { label: "Tipping", value: "`/tip` `/rain` `/airdrop`" },
      { label: "Wallet", value: "`/deposit` `/withdraw` `/wallet` `/balance`" },
      { label: "Market", value: "`/price` `/prices` `/convert` `/gas`" },
      { label: "Info", value: "`/history` `/leaderboard` `/stats` `/invite`" },
      {
        label: "Prefix",
        value: `Every command works with \`${PREFIX}\` too, e.g. \`${PREFIX}balance\``,
      },
    ],
  },
  {
    id: "tipping",
    label: "Tipping",
    summary: "Send, rain and airdrop tokens",
    title: "Tipping",
    description: "Instant transfers between Discord users. No gas, no fees.",
    fields: [
      {
        label: "Tip one user",
        value:
          "`/tip user amount token [chain]`\nExample: `/tip @alice 0.01 ETH`",
      },
      {
        label: "Rain on active members",
        value:
          "`/rain amount token [chain]`\nSplits evenly across up to 50 members.",
      },
      {
        label: "Airdrop with a claim button",
        value:
          "`/airdrop amount token slots [chain]`\nFirst come, first served. Expires after an hour.",
      },
      {
        label: "Notes",
        value:
          "Recipients need an account but no wallet — one is created automatically.",
      },
    ],
  },
  {
    id: "wallet",
    label: "Deposit & withdraw",
    summary: "Funds in, funds out",
    title: "Deposit & withdraw",
    description:
      "Each user gets one address per chain. Send crypto there to fund your Cryply balance.",
    fields: [
      {
        label: "Deposit",
        value:
          "`/deposit [chain]` shows your address and a chain picker\n`/deposit chain:bitcoin` for a specific chain",
      },
      {
        label: "Withdraw",
        value:
          "`/withdraw chain address amount token`\nExample: `/withdraw solana 7xK... 0.5 SOL`",
      },
      {
        label: "Wallets",
        value:
          "`/wallet view` every address\n`/wallet deposit chain:<name>`\n`/wallet withdraw ...`",
      },
      {
        label: "Balances",
        value:
          "`/balance` internal balances\n`/balance chain:<name>` on-chain balances including tokens",
      },
      {
        label: "Confirmation times",
        value:
          "EVM and Tron: seconds. Bitcoin and Litecoin: after 1 confirmation.",
      },
    ],
  },
  {
    id: "market",
    label: "Prices & tools",
    summary: "Quotes, conversions and fees",
    title: "Prices & tools",
    description: "Live market data from CoinGecko, cached for one minute.",
    fields: [
      {
        label: "Price",
        value: "`/price token`\nExample: `/price btc`",
      },
      {
        label: "Market overview",
        value: "`/prices [tokens]`\nDefaults to BTC, ETH, SOL, LTC, TRX, POL.",
      },
      {
        label: "Convert",
        value:
          "`/convert amount from to`\nExamples: `/convert 0.5 btc usd`, `/convert 250 usdt eth`",
      },
      {
        label: "Fees",
        value: "`/gas` compares transfer cost across every supported chain.",
      },
    ],
  },
  {
    id: "info",
    label: "History & stats",
    summary: "Activity, leaderboard and invites",
    title: "History & stats",
    description: "Everything about your account and the bot itself.",
    fields: [
      { label: "History", value: "`/history [type] [page]`" },
      { label: "Leaderboard", value: "`/leaderboard [token] [tips]`" },
      {
        label: "Stats",
        value: "`/stats` users, wallets, transactions, uptime",
      },
      { label: "Invite", value: "`/invite` add Cryply to another server" },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    summary: "Network, prefix and privacy",
    title: "Settings",
    description: "Your preferences are stored per Discord account.",
    fields: [
      {
        label: "Network",
        value:
          "`/network mainnet|testnet` — testnet uses Sepolia, Devnet, Nile and Bitcoin testnet.",
      },
      {
        label: "Notifications",
        value: `\`${PREFIX}notifications on|off\` toggles deposit and tip DMs.`,
      },
      {
        label: "Private keys",
        value: `\`${PREFIX}privatekey chain:<name>\` in DMs only. Never share them.`,
      },
      {
        label: "Prefix",
        value: `Use \`${PREFIX}\` instead of \`/\` for every command.`,
      },
    ],
  },
];

export const OWNER_CATEGORY: HelpCategory = {
  id: "owner",
  label: "Owner tools",
  summary: "Bot owner only",
  title: "Owner tools",
  description: "Restricted to Discord IDs listed in `OWNER_IDS`.",
  ownerOnly: true,
  fields: [
    { label: "Help", value: "`/owner help` or `$ownerhelp`" },
    {
      label: "Stats",
      value: "`/owner stats` — users, wallets, transactions, guilds, uptime",
    },
    {
      label: "Ban / unban",
      value: "`/owner ban user reason:` / `/owner unban user:`",
    },
    {
      label: "Look up a balance",
      value: "`/owner balanceof user: [chain:]`",
    },
    {
      label: "Broadcast",
      value: "`/owner broadcast message:` — DMs every known user",
    },
    {
      label: "Log channel",
      value: "`/owner logchannel channel:` or `off`",
    },
    {
      label: "Prefix",
      value: "`$owner stats`, `$owner ban @user reason`, `$ownerhelp`",
    },
  ],
};

export function helpCategory(id: string, isOwner: boolean): HelpCategory {
  const all = isOwner ? [...HELP_CATEGORIES, OWNER_CATEGORY] : HELP_CATEGORIES;
  return all.find((category) => category.id === id) ?? HELP_CATEGORIES[0];
}

export function availableCategories(isOwner: boolean): HelpCategory[] {
  return isOwner ? [...HELP_CATEGORIES, OWNER_CATEGORY] : HELP_CATEGORIES;
}
