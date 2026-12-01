# Cryply

> Tip crypto. Instantly.

A Discord crypto tipping bot powered by [Alchemy](https://www.alchemy.com/). Send tips, rain tokens, create airdrops, deposit and withdraw across **10 blockchains** — Bitcoin, Litecoin, Ethereum, Solana, Tron, Polygon and more — with mainnet and testnet support.

The entire in-Discord UI is built with **Components V2** — containers, accent colors, sections, separators and action rows. No embeds, and no unicode emoji anywhere in the interface (custom emoji can be layered on later).

---

## Features

| Feature     | Slash          | Prefix         | Description                            |
| ----------- | -------------- | -------------- | -------------------------------------- |
| Tip         | `/tip`         | `$tip`         | Instant off-chain tips between users   |
| Rain        | `/rain`        | `$rain`        | Distribute tokens to active members    |
| Airdrop     | `/airdrop`     | `$airdrop`     | First-come-first-served claim drops    |
| Wallet      | `/wallet`      | `$wallet`      | View your wallets on every chain       |
| Deposit     | `/deposit`     | `$deposit`     | Deposit address with a chain picker    |
| Balance     | `/balance`     | `$balance`     | On-chain + internal balances           |
| History     | `/history`     | —              | Transaction history with filters       |
| Leaderboard | `/leaderboard` | `$leaderboard` | Top tippers                            |
| Price       | `/price`       | `$price`       | Live token prices with 24h change      |
| Prices      | `/prices`      | `$prices`      | Market overview for the majors         |
| Convert     | `/convert`     | `$convert`     | Coin ⇄ coin and coin ⇄ USD quotes      |
| Gas         | `/gas`         | `$gas`         | Transfer cost on every supported chain |
| Stats       | `/stats`       | `$stats`       | Users, wallets, volume, uptime         |
| Invite      | `/invite`      | `$invite`      | Add Cryply to another server           |
| Network     | `/network`     | `$network`     | Toggle mainnet / testnet               |
| Withdraw    | `/withdraw`    | `$withdraw`    | Send funds to an external address      |
| Help        | `/help`        | `$help`        | Browsable help, category dropdown      |
| Overview    | —              | `$cryply`      | Bot stats and quick-action buttons     |

### Logging

Set `LOG_CHANNEL` to a Discord channel ID and the bot posts startup, server joins and
leaves, command errors, crashes, deposits, withdrawals and security events to that one
channel. Leave it empty to log to the console only.

### Owner commands

Hidden from `/help`, the command picker, and the category dropdown. They only work
for Discord IDs listed in `OWNER_IDS` — everyone else gets a permission error.

| Command            | Slash                        | Prefix                                            |
| ------------------ | ---------------------------- | ------------------------------------------------- |
| Owner help         | `/owner help`                | `$ownerhelp`                                      |
| Bot stats          | `/owner stats`               | `$owner stats`                                    |
| Ban / unban a user | `/owner ban`, `/owner unban` | `$owner ban @user [reason]`, `$owner unban @user` |
| Look up balances   | `/owner balanceof`           | `$owner balanceof @user [chain]`                  |
| DM everyone        | `/owner broadcast`           | `$owner broadcast <message>`                      |
| Set log channel    | `/owner logchannel`          | `$owner logchannel #channel` / `off`              |

## Supported Chains

| Chain     | Mainnet | Testnet  | Native | Address format            |
| --------- | ------- | -------- | ------ | ------------------------- |
| Bitcoin   | Yes     | Testnet3 | BTC    | Native segwit (`bc1...`)  |
| Litecoin  | Yes     | —        | LTC    | Native segwit (`ltc1...`) |
| Ethereum  | Yes     | Sepolia  | ETH    | EVM (`0x...`)             |
| Solana    | Yes     | Devnet   | SOL    | Base58                    |
| Tron      | Yes     | Nile     | TRX    | Base58 (`T...`)           |
| Polygon   | Yes     | Amoy     | POL    | EVM (`0x...`)             |
| Arbitrum  | Yes     | Sepolia  | ETH    | EVM (`0x...`)             |
| Optimism  | Yes     | Sepolia  | ETH    | EVM (`0x...`)             |
| Base      | Yes     | Sepolia  | ETH    | EVM (`0x...`)             |
| zkSync    | Yes     | Sepolia  | ETH    | EVM (`0x...`)             |
| Avalanche | Yes     | Fuji     | AVAX   | EVM (`0x...`)             |

## Tokens

USDT and USDC work end to end: deposit, tip, rain, airdrop, balance and withdraw.

| Token | Chains                                                                                      |
| ----- | ------------------------------------------------------------------------------------------- |
| USDT  | Ethereum, Polygon, Arbitrum, Optimism, Base, zkSync, Avalanche, Solana (SPL), Tron (TRC-20) |
| USDC  | Ethereum, Polygon, Arbitrum, Optimism, Base, zkSync, Avalanche, Solana (SPL), Tron (TRC-20) |
| DAI   | Ethereum                                                                                    |
| LINK  | Ethereum                                                                                    |
| WETH  | Ethereum, Polygon                                                                           |
| ARB   | Arbitrum                                                                                    |
| OP    | Optimism                                                                                    |
| WAVAX | Avalanche                                                                                   |

Tokens live on the same address as the native coin, so a deposit address never changes.
Balances are tracked per chain and per token, exactly like on-chain. `tether` is accepted
as an alias for USDT. See `src/blockchain/tokens.ts` for the contract registry.

### How each chain family is read

| Family             | Balances                                       | Deposits                                                  | Withdrawals                                           |
| ------------------ | ---------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| EVM                | Alchemy SDK                                    | Alchemy webhook + `getAssetTransfers` poll                | `ethers` + Alchemy RPC                                |
| Solana             | `@solana/web3.js`                              | `getSignaturesForAddress` poll (SOL + SPL)                | `transferSol` / `transferSplToken`                    |
| Bitcoin / Litecoin | Esplora (`mempool.space`, `litecoinspace.org`) | address tx poll, credited after 1 confirmation            | PSBT (BIP84 segwit), fee from `fee-estimates`         |
| Tron               | TronGrid account API                           | TronGrid `/v1/accounts/.../transactions` + TRC20 endpoint | TronGrid `createtransaction` / `triggersmartcontract` |

No API keys are required for Bitcoin, Litecoin, or Tron: they use the chains' public
HTTP APIs.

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

| Variable                      | Required | Default                    | Description                                       |
| ----------------------------- | -------- | -------------------------- | ------------------------------------------------- |
| `DISCORD_TOKEN`               | Yes      | —                          | Bot token from Discord Developer Portal           |
| `DISCORD_CLIENT_ID`           | Yes      | —                          | Application Client ID                             |
| `DISCORD_GUILD_ID`            | No       | —                          | Dev mode: restrict commands to one guild          |
| `ALCHEMY_API_KEY`             | Yes      | —                          | Alchemy API key                                   |
| `ALCHEMY_WEBHOOK_SIGNING_KEY` | No       | —                          | Optional: verify incoming Alchemy webhooks        |
| `TRON_API_KEY`                | No       | —                          | Optional TronGrid key for higher rate limits      |
| `ENCRYPTION_SECRET`           | Yes      | —                          | 32-byte hex string for AES-256-GCM key encryption |
| `DATABASE_URL`                | No       | `file:/app/data/cryply.db` | SQLite or Postgres URL                            |
| `API_PORT`                    | No       | `3000`                     | HTTP server port                                  |
| `API_HOST`                    | No       | `0.0.0.0`                  | HTTP server host                                  |
| `DEFAULT_NETWORK`             | No       | `mainnet`                  | Default network for new users                     |

> Database rename note: the SQLite file is now `cryply.db`. The bot migrates itself — on
> startup `prepareDatabaseUrl()` rewrites a `DATABASE_URL` that still points at
> `hodlr.db` and copies the existing database (including `-wal`/`-shm` sidecars) to
> `cryply.db` before Prisma connects. The old file is kept as a backup. To run the same
> check manually, use `npm run db:rename`.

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
│   ├── commands/         # 15 slash commands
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

| Method | Path                | Auth        | Description                           |
| ------ | ------------------- | ----------- | ------------------------------------- |
| `GET`  | `/health`           | None        | Liveness check                        |
| `GET`  | `/stats`            | None        | User, wallet, transaction counts      |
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
npm run db:rename     # Migrate hodlr.db -> cryply.db (also runs automatically at startup)
bash start.sh         # Panel hosting (Pterodactyl/Visihost): install, build, migrate, run
node index.js         # Same launcher, for panels that only accept a startup file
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
