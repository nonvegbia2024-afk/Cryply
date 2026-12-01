import dotenv from "dotenv";
dotenv.config();

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

export const config = {
  discord: {
    token: required("DISCORD_TOKEN"),
    clientId: required("DISCORD_CLIENT_ID"),
    guildId: process.env.DISCORD_GUILD_ID || null,
  },
  alchemy: {
    apiKey: required("ALCHEMY_API_KEY"),
    webhookSigningKey: process.env.ALCHEMY_WEBHOOK_SIGNING_KEY || "",
  },
  owners: {
    // Comma separated Discord user IDs. Empty means nobody can use owner commands.
    ids: (process.env.OWNER_IDS || process.env.OWNER_ID || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  },
  logs: {
    // Optional single channel that receives every bot log: errors, guild joins,
    // deposits, withdrawals, security events and startup messages.
    channelId: process.env.LOG_CHANNEL || process.env.LOG_CHANNEL_ID || "",
  },
  tron: {
    // Optional: TronGrid raises its rate limits when this header is present.
    apiKey: process.env.TRON_API_KEY || "",
  },
  encryption: {
    secret: required("ENCRYPTION_SECRET"),
  },
  database: {
    url: optional("DATABASE_URL", "file:/app/data/cryply.db"),
  },
  api: {
    port: parseInt(process.env.PORT || optional("API_PORT", "3000"), 10),
    host: optional("API_HOST", "0.0.0.0"),
  },
  defaultNetwork: optional("DEFAULT_NETWORK", "mainnet") as
    "mainnet" | "testnet",
} as const;
