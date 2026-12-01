export const PREFIX = "$";

/**
 * Brand identity.
 *
 * `icon` is optional artwork rendered as the card thumbnail. Leave it as an
 * https URL or set to null to disable thumbnails entirely.
 */
export const BRAND = {
  name: "Cryply",
  color: 0x7b61ff,
  icon: "https://i.ibb.co/qYZX9N8x/grok-image-1775350673726.jpg" as
    | string
    | null,
  tagline: "Tip crypto. Instantly.",
  supportNote: "Cryply support will never ask for your private key.",
} as const;

export const LIMITS = {
  maxRainRecipients: 50,
  maxAirdropSlots: 100,
  airdropExpiryMinutes: 60,
  minTipAmount: "0.000001",
  maxHistoryPerPage: 10,
  rateLimitPerMinute: 10,
  depositPollIntervalMs: 60_000,
} as const;

/**
 * Security thresholds.
 *
 * All raw amounts are strings representing the integer smallest-unit value
 * (wei for EVM, lamports for Solana). Use BigInt() to compare them.
 *
 * minDepositRaw:    ignore any incoming deposit below this — dust/spam protection.
 * largeDepositRaw:  post a Discord security alert for deposits above this.
 * largeWithdrawRaw: post a Discord security alert for withdrawals above this.
 */
export const SECURITY_LIMITS = {
  minDepositRaw: {
    // EVM chains — 0.00001 native token
    ethereum: "10000000000000", // 0.00001 ETH
    arbitrum: "10000000000000", // 0.00001 ETH
    optimism: "10000000000000", // 0.00001 ETH
    base: "10000000000000", // 0.00001 ETH
    zksync: "10000000000000", // 0.00001 ETH
    avalanche: "1000000000000000", // 0.001 AVAX
    polygon: "100000000000000000", // 0.1 POL
    // Solana — 0.001 SOL
    solana: "1000000", // 0.001 SOL (1,000,000 lamports)
    // UTXO chains — 1,000 sats / 10,000 litoshi minimum to avoid dust credits
    bitcoin: "1000",
    litecoin: "10000",
    // Tron — 0.1 TRX
    tron: "100000",
  } as Record<string, string>,

  largeDepositRaw: {
    // EVM — 0.1 ETH / 0.1 native equivalent
    ethereum: "100000000000000000", // 0.1 ETH
    arbitrum: "100000000000000000", // 0.1 ETH
    optimism: "100000000000000000", // 0.1 ETH
    base: "100000000000000000", // 0.1 ETH
    zksync: "100000000000000000", // 0.1 ETH
    avalanche: "5000000000000000000", // 5 AVAX
    polygon: "10000000000000000000000", // 10,000 POL
    solana: "1000000000", // 1 SOL
    bitcoin: "10000000", // 0.1 BTC
    litecoin: "100000000", // 1 LTC
    tron: "1000000000", // 1,000 TRX
  } as Record<string, string>,

  largeWithdrawRaw: {
    ethereum: "100000000000000000", // 0.1 ETH
    arbitrum: "100000000000000000", // 0.1 ETH
    optimism: "100000000000000000", // 0.1 ETH
    base: "100000000000000000", // 0.1 ETH
    zksync: "100000000000000000", // 0.1 ETH
    avalanche: "5000000000000000000", // 5 AVAX
    polygon: "10000000000000000000000", // 10,000 POL
    solana: "1000000000", // 1 SOL
    bitcoin: "10000000", // 0.1 BTC
    litecoin: "100000000", // 1 LTC
    tron: "1000000000", // 1,000 TRX
  } as Record<string, string>,
};

/**
 * UI palette for Components V2 containers (accent colors replace embed colors).
 */
export const COLORS = {
  brand: 0x7b61ff,
  success: 0x2ecc71,
  danger: 0xed4245,
  warning: 0xfaa61a,
  info: 0x5865f2,
  neutral: 0x4f545c,
  evm: 0x627eea,
  solana: 0x14f195,
  bitcoin: 0xf7931a,
  litecoin: 0x345d9d,
  tron: 0xff060a,
} as const;

export const TXN_TYPES = {
  TIP: "tip",
  RAIN: "rain",
  AIRDROP: "airdrop",
  DEPOSIT: "deposit",
  WITHDRAW: "withdraw",
} as const;
