---
title: Commands
description: Complete reference for all Cryply slash and prefix commands
---

All commands are available as Discord slash commands (`/command`) and prefix commands (`$command`).
Every chain in [Supported Chains](/chains/) works with every wallet command: Bitcoin and
Litecoin (`bc1...`/`ltc1...`), Solana, Tron (`T...`) and all EVM chains.

## Tipping

### `/tip` · `$tip @user <amount> <token> [chain]`

Any supported token works, including stablecoins: `usdt`, `usdc`, `dai`. `tether` is
accepted as an alias for `usdt`.

Send an instant off-chain tip to another user.

| Option   | Required | Description                       |
| -------- | -------- | --------------------------------- |
| `user`   | Yes      | The user to tip                   |
| `amount` | Yes      | Amount to send                    |
| `token`  | Yes      | Token symbol (e.g. ETH, USDC)     |
| `chain`  | No       | Blockchain — defaults to Ethereum |

```
/tip @alice 0.01 ETH
$tip @alice 0.01 ETH polygon
```

Tips are instant and gas-free. The recipient gets a DM notification.

---

### `/rain` · `$rain <amount> <token> [chain]`

Distribute tokens evenly among active server members.

| Option   | Required | Description                       |
| -------- | -------- | --------------------------------- |
| `amount` | Yes      | Total amount to distribute        |
| `token`  | Yes      | Token symbol                      |
| `chain`  | No       | Blockchain — defaults to Ethereum |

```
/rain 1 ETH
$rain 100 USDC arbitrum
```

Splits the amount across up to 50 members.

---

### `/airdrop` · slash only

Create a first-come-first-served claimable airdrop with a Claim button.

| Option   | Required | Description                       |
| -------- | -------- | --------------------------------- |
| `amount` | Yes      | Total amount                      |
| `token`  | Yes      | Token symbol                      |
| `slots`  | Yes      | Number of claim slots (1–100)     |
| `chain`  | No       | Blockchain — defaults to Ethereum |

```
/airdrop 0.5 ETH 10
/airdrop 50 USDC 25 chain:base
```

Each user can claim once. Expires after 1 hour.

---

## Wallet

### `/deposit` · `$deposit [chain]`

Your deposit address for one chain, with a dropdown to switch chains without rerunning
the command. Addresses are per-user and per-chain — never send funds to the wrong network.

```
/deposit chain:bitcoin
$deposit ethereum
```

### `/withdraw` · `$withdraw <chain> <address> <amount> <token>`

The slash form of `/wallet withdraw`. Validates the destination address against the chain
before signing, then broadcasts and shows the explorer link.

```
/withdraw chain:solana address:... amount:0.1 token:SOL
```

### `/wallet view` · `$wallet`

View all your wallet addresses across every chain.

### `/wallet deposit` · `$wallet deposit <chain>`

Get your deposit address for a specific chain. Deposits are detected automatically by the polling system — no webhook setup needed.

```
/wallet deposit chain:ethereum
$wallet deposit solana
```

### `/wallet withdraw` · `$withdraw <chain> <address> <amount> <token>`

Withdraw tokens to an external wallet address. The transaction is signed and broadcast
on-chain. Stablecoins withdraw as their real token (ERC-20, TRC-20 or SPL), for example
`withdraw chain:tron address:T... amount:25 token:USDT`.

```
/wallet withdraw chain:ethereum address:0x... amount:0.01 token:ETH
$withdraw ethereum 0x... 0.01 ETH
```

---

## Balance

### `/balance` · `$balance [chain]`

Check your balances. Without a chain, shows internal (tip/rain) balances across all
chains. Specify a chain for a full on-chain view including ERC20, SPL and TRC20 tokens —
internal balances are added on top of the on-chain amount for each asset.

```
/balance
/balance chain:ethereum
$balance ethereum
```

---

## Info

### `/history` · slash only

View your transaction history with optional filters.

| Option | Required | Description                                   |
| ------ | -------- | --------------------------------------------- |
| `type` | No       | Filter: tip, rain, airdrop, deposit, withdraw |
| `page` | No       | Page number                                   |

### `/leaderboard` · `$leaderboard [limit]`

Top tippers ranked by total tips sent. Limit defaults to 10, max 25.

### `/price` · `$price <token>`

Live USD price and 24h change. Supported: ETH, SOL, AVAX, POL, ARB, OP, USDC, USDT, DAI, LINK, WETH, BTC.

---

### `/prices` · `$prices [tokens]`

Market overview card for the majors. Defaults to BTC, ETH, SOL, LTC, TRX, POL; pass a
space separated list to quote up to ten symbols.

### `/convert` · `$convert <amount> <from> <to>`

Coin to coin and coin to USD conversion at the live spot price.

```
/convert 0.5 btc usd
$convert 250 usdt eth
```

### `/gas` · `$gas`

Cost of a simple transfer on every chain supported by your current network: gwei and
native cost on EVM chains, sat/vB estimates for Bitcoin and Litecoin, the flat Solana
fee, and the Tron energy price. Handy before a withdrawal.

## Settings

### `/network` · `$network [mainnet|testnet]`

View or switch your network. All commands respect your network setting. Omit the mode to see what you're currently on.

```
/network testnet
$network mainnet
$network
```

### `/stats` · `$stats`

Bot-wide usage: users, wallets, transaction counts, tips, tracked chains and uptime.

### `/invite` · `$invite`

Invite link for adding Cryply to another server. Pass `admin:true` to request
manage-server permissions instead of the minimal set.

### `/help` · `$help [command]`

Two dropdowns: one for the category (overview, tipping, deposit & withdraw, prices &
tools, history & stats, settings) and one for the commands inside it. Each page is a
Components V2 card. Every registered command appears somewhere — anything not grouped
manually lands in a **More** category automatically. Owner-only pages are never listed for
regular users.

Help text never prints a slash or prefix symbol: commands are named plainly, and the copy
explains that they work both ways. The `command` option autocompletes from the live
registry.

```
/help
/help command:withdraw
$help
$help withdraw
```

---

## Overview

### `$cryply`

Prefix-only overview card: bot-wide stats, your current network, supported chains, and
quick-action buttons (balance, deposit, withdraw, tip, leaderboard, prices, help).

### `$config`

View your current settings: network, DM notification preference, user id, and the settings
commands.

### `$owner` · `$ownerhelp` · `/owner`

Owner-only tools, hidden from `/help` and the category dropdown. Only Discord IDs in
`OWNER_IDS` can run them; anyone else gets a permission error. Subcommands: `help`,
`stats`, `ban`, `unban`, `balanceof`, `broadcast`, `logchannel`.

```
/owner stats
$owner ban @user spam
$owner logchannel #logs
$ownerhelp
```

### `$notifications on|off`

Toggle DM notifications for tips, rain, airdrops and deposits.

---

## Chain names

Every command that takes a chain accepts the chain id (`litecoin`), the ticker (`ltc`) or
the display name (`Litecoin`), in any case. Short forms: `btc`, `ltc`, `eth`, `sol`, `trx`,
`matic`/`pol`, `arb`, `op`, `avax`, `zk`.

## Interface

All bot output is rendered with **Components V2**: parallel-safe containers with accent
colors, separators and action rows. There are no embeds, and no unicode emoji are used in
the UI — buttons and cards are text-only for now.

Help itself is navigated with two dropdowns: pick a category, then pick a command inside
it. Every registered command appears, and help text never prints a slash or prefix symbol —
commands are referred to by name only.

## Logging

Set `LOG_CHANNEL` in `.env` to a channel ID and the bot writes everything there:

| Event       | Example                                                                         |
| ----------- | ------------------------------------------------------------------------------- |
| Startup     | bot online, account tag, server and command counts                              |
| Servers     | added to a server, removed from a server                                        |
| Errors      | failed slash command, failed prefix command, unhandled rejection, crash on boot |
| Deposits    | credited deposits with amount, chain and tx hash                                |
| Withdrawals | completed and failed withdrawals                                                |
| Security    | bans, rate-limit bursts, large deposits and withdrawals                         |

Per-server log channels (set with `logchannel`) still work and receive the same cards as
before; `LOG_CHANNEL` is the single operator channel on top of that.
