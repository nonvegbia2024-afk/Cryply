# Cryply

> Tip crypto. Instantly.

A Discord crypto tipping bot powered by [Alchemy](https://www.alchemy.com/). Send tips, rain tokens, create airdrops, deposit and withdraw across **8 blockchains** with full **testnet** and **mainnet** support.

The entire in-Discord UI is built with **Components V2** — containers, accent colors, sections, separators and action rows. No embeds, and no unicode emoji anywhere in the interface (custom emoji can be layered on later).

---

## Features

| Feature | Slash | Prefix | Description |
|---------|-------|--------|-------------|
| Tip | `/tip` | `$tip` | Instant off-chain tips between users |
| Rain | `/rain` | `$rain` | Distribute tokens to active members |
| Airdrop | `/airdrop` | `$airdrop` | First-come-first-served claim drops |
| Wallet | `/wallet` | `$wallet` | View, deposit, and withdraw |
| Balance | `/balance` | `$balance` | On-chain + internal balances |
| History | `/history` | — | Transaction history with filters |
| Leaderboard | `/leaderboard` | `$leaderboard` | Top tippers |
| Price | `/price` | `$price` | Live token prices with 24h change |
| Network | `/network` | `$network` | Toggle mainnet / testnet |
| Help | `/help` | `$help` | Command reference |
| Overview | — | `$cryply` | Bot stats and quick-action buttons |

## Supported Chains

| Chain | Mainnet | Testnet | Native |
|-------|---------|---------|--------|
| Ethereum | Yes | Sepolia | ETH |
| Polygon | Yes | Amoy | POL |
| Arbitrum | Yes | Sepolia | ETH |
| Optimism | Yes | Sepolia | ETH |
| Base | Yes | Sepolia | ETH |
| zkSync | Yes | Sepolia | ETH |
| Avalanche | Yes | Fuji | AVAX |
| Solana | Yes | Devnet | SOL |

## UI — Components V2

Everything the bot sends lives in `src/bot/components`:

```
components/
├── ui.ts      # primitives: Card, v2(), v2Ephemeral(), v2Edit(), dividers, meters
├── cards.ts   # domain cards: tip, rain, airdrop, wallet, balance, withdraw, price...
└── buttons.ts # action rows inside containers
```

A card is a `ContainerBuilder` with an accent color, an optional thumbnail section, text
displays, separators, fields and action rows:

```ts
import { v2Ephemeral } from "./components/ui.js";
import { errorCard } from "./components/cards.js";

await interaction.reply(v2Ephemeral(errorCard("Token not found.")));
```

- `v2(...)` — reply / send / DM payload with `MessageFlags.IsComponentsV2`
- `v2Ephemeral(...)` — adds `MessageFlags.Ephemeral`
- `v2Edit(...)` — for `editReply` / `message.edit` (the flag can only be set, never removed)

Buttons are passed either as extra arguments to `v2()` (they attach to the last container) or
with `card.addActionRow(row)`. There are no emoji anywhere: labels are text-only, and the
palette lives in `COLORS` (`src/utils/constants.ts`).

## How Deposits Work

Deposits are detected automatically — no webhook setup required. The bot polls every 60 seconds using Alchemy's `getAssetTransfers` API for all registered wallet addresses. Duplicate transactions are filtered by hash so nothing gets credited twice. Alchemy webhooks are still supported if you want real-time detection (`ALCHEMY_WEBHOOK_SIGNING_KEY` + POST `/webhooks/alchemy`).

## Quick Start

```bash
git clone https://github.com/nonvegbia2024-afk/Cryply.git
cd Cryply
npm install
cp .env.example .env
```

Edit `.env` — minimum required:

```env
DISCORD_TOKEN=
DISCORD_CLIENT_ID=
ALCHEMY_API_KEY=
ENCRYPTION_SECRET=   # openssl rand -hex 32
```

```bash
npx prisma db push
npm run deploy-commands
npm run dev
```

Requires **discord.js 14.19+** for Components V2 (this repo pins `^14.28.1`).

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DISCORD_TOKEN` | Yes | — | Bot token from Discord Developer Portal |
| `DISCORD_CLIENT_ID` | Yes | — | Application Client ID |
| `DISCORD_GUILD_ID` | No | — | Dev mode: restrict commands to one guild |
| `ALCHEMY_API_KEY` | Yes | — | Alchemy API key |
| `ALCHEMY_WEBHOOK_SIGNING_KEY` | No | — | Optional: verify incoming Alchemy webhooks |
| `ENCRYPTION_SECRET` | Yes | — | 32-byte hex string for AES-256-GCM key encryption |
| `DATABASE_URL` | No | `file:/app/data/cryply.db` | SQLite or Postgres URL |
| `API_PORT` | No | `3000` | HTTP server port |
| `API_HOST` | No | `0.0.0.0` | HTTP server host |
| `DEFAULT_NETWORK` | No | `mainnet` | Default network for new users |

> Renaming note: the default SQLite file is now `cryply.db`. If you already have data in
> `hodlr.db`, either point `DATABASE_URL` at the old file or copy it to the new name.

Generate `ENCRYPTION_SECRET`:

```bash
openssl rand -hex 32
```

## Architecture

```
src/
├── index.ts              # Entry point — DB, API, poller, bot
├── config.ts             # Env config
├── bot/
│   ├── commands/         # 10 slash commands
│   ├── prefix/           # Prefix command router ($)
│   ├── events/           # ready, interactionCreate, messageCreate, guildMemberAdd
│   └── components/       # Components V2 cards, ui primitives, buttons
├── core/                 # Business logic — tip, rain, airdrop, withdraw, deposit
├── blockchain/           # Alchemy SDK, ethers.js, Solana web3, providers
├── database/             # Prisma client + repositories
├── api/                  # Fastify — /health, /stats, /webhooks/alchemy
└── utils/                # Crypto, format, logger, rate-limit, constants
```

## Deployment

### Docker

```bash
docker-compose up -d
```

### Railway

1. Connect repo to [Railway](https://railway.app)
2. Set env vars in the Railway dashboard
3. Add a Volume mounted at `/app/data` (for SQLite persistence), or add the Postgres plugin
4. Deploy — uses `railway.toml` + `Dockerfile` automatically

### Manual

```bash
npm run build
npx prisma migrate deploy
npm start
```

## API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | None | Liveness check |
| `GET` | `/stats` | None | User, wallet, transaction counts |
| `POST` | `/webhooks/alchemy` | HMAC-SHA256 | Real-time deposit events from Alchemy |

## Security

- Private keys encrypted at rest with **AES-256-GCM**
- Alchemy webhook payloads verified via HMAC-SHA256
- Per-user rate limiting: 10 commands/minute
- Sensitive replies (wallets, balances) are ephemeral
- Keys never leave the server

## Development

```bash
npm run dev           # Hot-reload dev server
npm run build         # TypeScript compile
npm run deploy-commands  # Register slash commands
npm run db:migrate    # Run Prisma migrations
npm run db:generate   # Regenerate Prisma client
npm run format        # Prettier
npm run lint          # ESLint
```

## License

The original source carries a proprietary "all rights reserved" license from its
author (see [LICENSE](./LICENSE)). Rebranding the project does not change those terms —
make sure you have the rights you need before distributing it.

---

Built with [Discord.js](https://discord.js.org/) · [Alchemy SDK](https://www.alchemy.com/sdk) · [ethers.js](https://docs.ethers.org/) · [Prisma](https://www.prisma.io/) · [Fastify](https://fastify.dev/)
