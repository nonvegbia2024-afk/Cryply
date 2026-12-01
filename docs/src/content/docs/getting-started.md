---
title: Getting Started
description: Set up Cryply in your Discord server
---

## Prerequisites

- **Node.js 20+** — [Download](https://nodejs.org/)
- **Discord Bot Token** — [Discord Developer Portal](https://discord.com/developers/applications)
- **Alchemy API Key** — [alchemy.com](https://www.alchemy.com/)

## Installation

```bash
git clone https://github.com/nonvegbia2024-afk/Cryply.git
cd Cryply
npm install
cp .env.example .env
```

## Configuration

Fill in `.env`:

| Variable            | Required | Description                                                          |
| ------------------- | -------- | -------------------------------------------------------------------- |
| `DISCORD_TOKEN`     | Yes      | Bot token from Discord Developer Portal                              |
| `DISCORD_CLIENT_ID` | Yes      | Application Client ID                                                |
| `ALCHEMY_API_KEY`   | Yes      | Alchemy API key                                                      |
| `ENCRYPTION_SECRET` | Yes      | 32-byte hex for wallet encryption                                    |
| `OWNER_IDS`         | No       | Comma-separated Discord IDs allowed to run `/owner` and `$ownerhelp` |

Generate `ENCRYPTION_SECRET`:

```bash
openssl rand -hex 32
```

## Database

```bash
npx prisma db push
```

For PostgreSQL, set `DATABASE_URL` to your connection string and update
`prisma/schema.prisma` to use `provider = "postgresql"`.

### Upgrading from Hodlr

Nothing to do. The default SQLite file is `cryply.db`; on startup the bot rewrites a
`DATABASE_URL` that still points at `hodlr.db` and copies the existing database (with
its `-wal`/`-shm` sidecars) to `cryply.db` before Prisma connects. The old file stays
behind as a backup. Run the same check manually with:

```bash
npm run db:rename
```

Startup also repairs data written by older builds: Solana wallet addresses that were
lowercased (base58 is case-sensitive) are re-derived from the stored key, and legacy
mixed-case token contract keys are lowercased so balances line up again.

## Register Slash Commands

```bash
npm run deploy-commands
```

Set `DISCORD_GUILD_ID` in `.env` during development to register commands instantly to one server instead of waiting for global propagation (~1 hour).

## Start

```bash
npm run dev    # development, hot reload
npm run build && npm start  # production
```

## Invite the Bot

```
https://discord.com/api/oauth2/authorize?client_id=CLIENT_ID&permissions=277025770560&scope=bot%20applications.commands
```

Required permissions: Send Messages, Embed Links, Use Slash Commands, Read Message History.

## First Steps

1. Switch to testnet: `/network testnet` or `$network testnet`
2. Get a deposit address: `/wallet deposit chain:ethereum`
3. Fund it from a [Sepolia faucet](https://sepoliafaucet.com/)
4. Wait up to 60 seconds for the deposit poller to pick it up
5. Check your balance: `/balance chain:ethereum`
6. Send a tip: `/tip @friend 0.001 ETH`
