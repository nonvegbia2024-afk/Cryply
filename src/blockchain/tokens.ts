export interface TokenInfo {
  symbol: string;
  name: string;
  decimals: number;
  contractAddress: string;
  chainId: string;
}

export const KNOWN_TOKENS: TokenInfo[] = [
  // Ethereum mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    chainId: "ethereum",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    chainId: "ethereum",
  },
  {
    symbol: "DAI",
    name: "Dai Stablecoin",
    decimals: 18,
    contractAddress: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    chainId: "ethereum",
  },
  {
    symbol: "WETH",
    name: "Wrapped Ether",
    decimals: 18,
    contractAddress: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    chainId: "ethereum",
  },
  {
    symbol: "LINK",
    name: "Chainlink Token",
    decimals: 18,
    contractAddress: "0x514910771AF9Ca656af840dff83E8264EcF986CA",
    chainId: "ethereum",
  },

  // Polygon mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    chainId: "polygon",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    chainId: "polygon",
  },
  {
    symbol: "WETH",
    name: "Wrapped Ether",
    decimals: 18,
    contractAddress: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
    chainId: "polygon",
  },

  // Arbitrum mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    chainId: "arbitrum",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    chainId: "arbitrum",
  },
  {
    symbol: "ARB",
    name: "Arbitrum",
    decimals: 18,
    contractAddress: "0x912CE59144191C1204E64559FE8253a0e49E6548",
    chainId: "arbitrum",
  },

  // Optimism mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    chainId: "optimism",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    chainId: "optimism",
  },
  {
    symbol: "OP",
    name: "Optimism",
    decimals: 18,
    contractAddress: "0x4200000000000000000000000000000000000042",
    chainId: "optimism",
  },

  // Base mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    chainId: "base",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
    chainId: "base",
  },

  // zkSync mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0x1d17CBcF0D6D143135aE902365D2E5e2A16538D4",
    chainId: "zksync",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0x493257fD37EDB34451f62EDf8D2a0C418852bA4C",
    chainId: "zksync",
  },

  // Avalanche mainnet
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
    chainId: "avalanche",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",
    chainId: "avalanche",
  },
  {
    symbol: "WAVAX",
    name: "Wrapped AVAX",
    decimals: 18,
    contractAddress: "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7",
    chainId: "avalanche",
  },

  // Solana mainnet (SPL mints)
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    chainId: "solana",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    chainId: "solana",
  },

  // Tron mainnet (TRC20)
  {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    contractAddress: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
    chainId: "tron",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contractAddress: "TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8",
    chainId: "tron",
  },
];

/** Spellings people use for the common stablecoins. */
const TOKEN_ALIASES: Record<string, string> = {
  tether: "USDT",
  "tether usd": "USDT",
  tetherusd: "USDT",
  "usd-coin": "USDC",
  usdcoin: "USDC",
};

/** Normalise a user-typed symbol: aliases, case and stray whitespace. */
export function normalizeTokenSymbol(input: string): string {
  const raw = input.trim().replace(/^\$/, "");
  const alias = TOKEN_ALIASES[raw.toLowerCase()];
  return (alias ?? raw).toUpperCase();
}

export function findToken(
  symbol: string,
  chainId: string,
): TokenInfo | undefined {
  const wanted = normalizeTokenSymbol(symbol);
  const token = KNOWN_TOKENS.find(
    (t) => t.symbol.toUpperCase() === wanted && t.chainId === chainId,
  );
  return token ? normalizeToken(token) : undefined;
}

/** Look a token up by contract / mint address on one chain. */
export function findTokenByAddress(
  chainId: string,
  address: string,
): TokenInfo | undefined {
  const sensitive = isCaseSensitiveChain(chainId);
  const needle = sensitive ? address : address.toLowerCase();
  const token = KNOWN_TOKENS.find((t) => {
    if (t.chainId !== chainId) return false;
    return sensitive
      ? t.contractAddress === needle
      : t.contractAddress.toLowerCase() === needle;
  });
  return token ? normalizeToken(token) : undefined;
}

/**
 * Decimals for a deposit or withdrawal of `token` on `chainId`.
 *
 * Token transfers carry their own decimals (USDT is 6 while its EVM host chain
 * is 18), so reading the native decimals would credit amounts 10^12 too large.
 */
export function resolveTokenDecimals(params: {
  chainId: string;
  token: string;
  symbol?: string;
  fallback: number;
}): number {
  if (!params.token || params.token === "native") return params.fallback;

  const byAddress = findTokenByAddress(params.chainId, params.token);
  if (byAddress) return byAddress.decimals;

  if (params.symbol) {
    const bySymbol = findToken(params.symbol, params.chainId);
    if (bySymbol) return bySymbol.decimals;
  }

  // Unknown ERC-20 default; almost every one is 18 decimals except stables,
  // which are in the registry above.
  return params.chainId === "solana" || params.chainId === "tron" ? 6 : 18;
}

export function getTokensForChain(chainId: string): TokenInfo[] {
  return KNOWN_TOKENS.filter((t) => t.chainId === chainId).map(normalizeToken);
}

/**
 * Base58 addresses (Tron TRC-20, Solana SPL mints) are case-sensitive, so the
 * contract string must be preserved. EVM hex addresses are case-insensitive and
 * are lowercased so balance keys always match.
 */
function isCaseSensitiveChain(chainId: string): boolean {
  return chainId === "tron" || chainId === "solana";
}

function normalizeToken(token: TokenInfo): TokenInfo {
  if (isCaseSensitiveChain(token.chainId)) return token;
  return { ...token, contractAddress: token.contractAddress.toLowerCase() };
}

/** Every token symbol available on at least one chain, deduplicated. */
export function getAllTokenSymbols(): string[] {
  return [...new Set(KNOWN_TOKENS.map((t) => t.symbol))].sort();
}
