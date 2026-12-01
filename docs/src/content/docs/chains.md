---
title: Supported Chains
description: All blockchains supported by Cryply
---

Cryply supports **10 blockchains**: Bitcoin, Litecoin, Ethereum, Solana, Tron, Polygon,
Arbitrum, Optimism, Base, zkSync and Avalanche. EVM chains and Solana go through the
[Alchemy](https://www.alchemy.com/) API; Bitcoin and Litecoin use public Esplora
endpoints; Tron uses the public TronGrid API. No extra API keys are needed for the
non-Alchemy chains.

## EVM Chains

### Ethereum

|                    |                                                 |
| ------------------ | ----------------------------------------------- |
| **Native Token**   | ETH                                             |
| **Mainnet**        | eth-mainnet                                     |
| **Testnet**        | eth-sepolia                                     |
| **Explorer**       | [etherscan.io](https://etherscan.io)            |
| **Testnet Faucet** | [sepoliafaucet.com](https://sepoliafaucet.com/) |

### Polygon

|                  |                                            |
| ---------------- | ------------------------------------------ |
| **Native Token** | POL                                        |
| **Mainnet**      | polygon-mainnet                            |
| **Testnet**      | polygon-amoy                               |
| **Explorer**     | [polygonscan.com](https://polygonscan.com) |

### Arbitrum

|                  |                                    |
| ---------------- | ---------------------------------- |
| **Native Token** | ETH                                |
| **Mainnet**      | arb-mainnet                        |
| **Testnet**      | arb-sepolia                        |
| **Explorer**     | [arbiscan.io](https://arbiscan.io) |

### Optimism

|                  |                                                            |
| ---------------- | ---------------------------------------------------------- |
| **Native Token** | ETH                                                        |
| **Mainnet**      | opt-mainnet                                                |
| **Testnet**      | opt-sepolia                                                |
| **Explorer**     | [optimistic.etherscan.io](https://optimistic.etherscan.io) |

### Base

|                  |                                      |
| ---------------- | ------------------------------------ |
| **Native Token** | ETH                                  |
| **Mainnet**      | base-mainnet                         |
| **Testnet**      | base-sepolia                         |
| **Explorer**     | [basescan.org](https://basescan.org) |

### zkSync

|                  |                                                  |
| ---------------- | ------------------------------------------------ |
| **Native Token** | ETH                                              |
| **Mainnet**      | zksync-mainnet                                   |
| **Testnet**      | zksync-sepolia                                   |
| **Explorer**     | [explorer.zksync.io](https://explorer.zksync.io) |

### Avalanche

|                  |                                      |
| ---------------- | ------------------------------------ |
| **Native Token** | AVAX                                 |
| **Mainnet**      | avax-mainnet                         |
| **Testnet**      | avax-fuji                            |
| **Explorer**     | [snowtrace.io](https://snowtrace.io) |

## Non-EVM Chains

### Bitcoin

|                    |                                                        |
| ------------------ | ------------------------------------------------------ |
| **Native Token**   | BTC                                                    |
| **Address format** | Native segwit / BIP84 (`bc1...`)                       |
| **Mainnet API**    | [mempool.space](https://mempool.space)                 |
| **Testnet**        | Bitcoin testnet3 (`tb1...`), same API under `/testnet` |
| **Explorer**       | [mempool.space](https://mempool.space)                 |

Deposits are credited after one confirmation. Withdrawals build a PSBT, pick UTXOs
automatically and take the fee rate from the node's `fee-estimates` endpoint.

### Litecoin

|                    |                                                |
| ------------------ | ---------------------------------------------- |
| **Native Token**   | LTC                                            |
| **Address format** | Native segwit / BIP84 (`ltc1...`)              |
| **Mainnet API**    | [litecoinspace.org](https://litecoinspace.org) |
| **Testnet**        | Not available — Litecoin runs on mainnet only  |
| **Explorer**       | [litecoinspace.org](https://litecoinspace.org) |

### Tron

|                    |                                      |
| ------------------ | ------------------------------------ |
| **Native Token**   | TRX                                  |
| **Address format** | Base58 (`T...`)                      |
| **Mainnet API**    | [TronGrid](https://www.trongrid.io)  |
| **Testnet**        | Nile (`nile.trongrid.io`)            |
| **Explorer**       | [tronscan.org](https://tronscan.org) |

Tron wallets are derived with the standard `m/44'/195'/0'/0/0` path. Set `TRON_API_KEY`
to lift TronGrid's public rate limits; everything works without it. Deposits are
detected for native TRX and for every TRC20 token in the registry (USDT, USDC).
Withdrawals are signed locally and broadcast through TronGrid; TRC20 transfers set a
100 TRX fee limit.

### Solana

|                    |                                         |
| ------------------ | --------------------------------------- |
| **Native Token**   | SOL                                     |
| **Mainnet**        | solana-mainnet                          |
| **Testnet**        | solana-devnet                           |
| **Explorer**       | [solscan.io](https://solscan.io)        |
| **Testnet Faucet** | [solfaucet.com](https://solfaucet.com/) |

Solana uses a separate wallet format (Ed25519 keypairs) from EVM chains. Cryply manages
every chain family for you: each user gets an EVM address, a Solana address, a Tron
address, and one native segwit address each for Bitcoin and Litecoin. All keys are
derived deterministically per user and chain, then encrypted at rest.

## Supported Tokens

Each chain supports its **native token** plus the stablecoins and wrapped assets listed
in `src/blockchain/tokens.ts`:

| Token | Chains                                                                                     |
| ----- | ------------------------------------------------------------------------------------------ |
| BTC   | Bitcoin                                                                                    |
| LTC   | Litecoin                                                                                   |
| TRX   | Tron                                                                                       |
| ETH   | Ethereum, Arbitrum, Optimism, Base, zkSync                                                 |
| SOL   | Solana                                                                                     |
| POL   | Polygon                                                                                    |
| AVAX  | Avalanche                                                                                  |
| USDC  | Ethereum, Polygon, Arbitrum, Optimism, Base, zkSync, Avalanche, Solana (SPL)               |
| USDT  | Ethereum, Polygon, Arbitrum, Optimism, Base, zkSync, Avalanche, Solana (SPL), Tron (TRC20) |
| DAI   | Ethereum                                                                                   |
| LINK  | Ethereum                                                                                   |
| WETH  | Ethereum, Polygon                                                                          |
| ARB   | Arbitrum                                                                                   |
| OP    | Optimism                                                                                   |
| WAVAX | Avalanche                                                                                  |

Contract addresses are normalised to lowercase for EVM chains. Tron TRC-20 contracts and
Solana SPL mints are base58 and case-sensitive, so they are stored verbatim — that keeps
deposit detection, balance rows and withdrawals pointing at the same asset.

### How token amounts are handled

Every token is tracked per chain and per token address, so USDT on Tron and USDT on
Ethereum are separate balances. Decimals come from the token registry (USDT and USDC are
6 decimals on every chain), never from the host chain — an 18-decimal ETH reader would
otherwise credit a 10 USDT deposit as 10,000,000,000,000 USDT.

Supported everywhere the token exists:

- **Deposit** — send the token to your normal address on that chain; the poller and webhook
  detect ERC-20, TRC-20 and SPL transfers.
- **Tip, rain, airdrop** — pass the symbol, e.g. `usdt`; `tether` is accepted as an alias.
- **Balance** — `/balance` shows native plus token balances per chain.
- **Withdraw** — the same symbol moves the token on-chain via the right contract or mint.
