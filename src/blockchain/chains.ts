import { Network } from "alchemy-sdk";

export type ChainFamily = "evm" | "solana" | "utxo" | "tron";

export interface ChainNetwork {
  /** Block explorer root, no trailing slash. */
  explorer: string;
  /** Alchemy network enum (EVM and Solana only). */
  network?: Network;
  /** Alchemy RPC host suffix, e.g. `eth-mainnet` (EVM and Solana only). */
  rpcSuffix?: string;
  /** HTTP API used by the chain's own provider (Esplora for UTXO, TronGrid for Tron). */
  apiUrl?: string;
}

export interface ChainConfig {
  id: string;
  name: string;
  type: ChainFamily;
  nativeToken: string;
  nativeDecimals: number;
  mainnet: ChainNetwork;
  /** null when the chain has no public testnet wired up in this bot. */
  testnet: ChainNetwork | null;
  color: number;
  derivationPath: string;
}

const EVM_PATH = "m/44'/60'/0'/0/0";

export const CHAINS: Record<string, ChainConfig> = {
  bitcoin: {
    id: "bitcoin",
    name: "Bitcoin",
    type: "utxo",
    nativeToken: "BTC",
    nativeDecimals: 8,
    mainnet: {
      explorer: "https://mempool.space",
      apiUrl: "https://mempool.space/api",
    },
    testnet: {
      explorer: "https://mempool.space/testnet",
      apiUrl: "https://mempool.space/testnet/api",
    },
    color: 0xf7931a,
    derivationPath: "m/84'/0'/0'/0/0",
  },
  ethereum: {
    id: "ethereum",
    name: "Ethereum",
    type: "evm",
    nativeToken: "ETH",
    nativeDecimals: 18,
    mainnet: {
      network: Network.ETH_MAINNET,
      rpcSuffix: "eth-mainnet",
      explorer: "https://etherscan.io",
    },
    testnet: {
      network: Network.ETH_SEPOLIA,
      rpcSuffix: "eth-sepolia",
      explorer: "https://sepolia.etherscan.io",
    },
    color: 0x627eea,
    derivationPath: EVM_PATH,
  },
  solana: {
    id: "solana",
    name: "Solana",
    type: "solana",
    nativeToken: "SOL",
    nativeDecimals: 9,
    mainnet: {
      network: Network.SOLANA_MAINNET,
      rpcSuffix: "solana-mainnet",
      explorer: "https://solscan.io",
    },
    testnet: {
      network: Network.SOLANA_DEVNET,
      rpcSuffix: "solana-devnet",
      explorer: "https://solscan.io?cluster=devnet",
    },
    color: 0x14f195,
    derivationPath: "m/44'/501'/0'/0'",
  },
  tron: {
    id: "tron",
    name: "Tron",
    type: "tron",
    nativeToken: "TRX",
    nativeDecimals: 6,
    mainnet: {
      explorer: "https://tronscan.org",
      apiUrl: "https://api.trongrid.io",
    },
    testnet: {
      explorer: "https://nile.tronscan.org",
      apiUrl: "https://nile.trongrid.io",
    },
    color: 0xff060a,
    derivationPath: "m/44'/195'/0'/0/0",
  },
  litecoin: {
    id: "litecoin",
    name: "Litecoin",
    type: "utxo",
    nativeToken: "LTC",
    nativeDecimals: 8,
    mainnet: {
      explorer: "https://litecoinspace.org",
      apiUrl: "https://litecoinspace.org/api",
    },
    // No public Esplora instance is available for Litecoin testnet.
    testnet: null,
    color: 0x345d9d,
    derivationPath: "m/84'/2'/0'/0/0",
  },
  polygon: {
    id: "polygon",
    name: "Polygon",
    type: "evm",
    nativeToken: "POL",
    nativeDecimals: 18,
    mainnet: {
      network: Network.MATIC_MAINNET,
      rpcSuffix: "polygon-mainnet",
      explorer: "https://polygonscan.com",
    },
    testnet: {
      network: Network.MATIC_AMOY,
      rpcSuffix: "polygon-amoy",
      explorer: "https://amoy.polygonscan.com",
    },
    color: 0x8247e5,
    derivationPath: EVM_PATH,
  },
  arbitrum: {
    id: "arbitrum",
    name: "Arbitrum",
    type: "evm",
    nativeToken: "ETH",
    nativeDecimals: 18,
    mainnet: {
      network: Network.ARB_MAINNET,
      rpcSuffix: "arb-mainnet",
      explorer: "https://arbiscan.io",
    },
    testnet: {
      network: Network.ARB_SEPOLIA,
      rpcSuffix: "arb-sepolia",
      explorer: "https://sepolia.arbiscan.io",
    },
    color: 0x28a0f0,
    derivationPath: EVM_PATH,
  },
  optimism: {
    id: "optimism",
    name: "Optimism",
    type: "evm",
    nativeToken: "ETH",
    nativeDecimals: 18,
    mainnet: {
      network: Network.OPT_MAINNET,
      rpcSuffix: "opt-mainnet",
      explorer: "https://optimistic.etherscan.io",
    },
    testnet: {
      network: Network.OPT_SEPOLIA,
      rpcSuffix: "opt-sepolia",
      explorer: "https://sepolia-optimism.etherscan.io",
    },
    color: 0xff0420,
    derivationPath: EVM_PATH,
  },
  base: {
    id: "base",
    name: "Base",
    type: "evm",
    nativeToken: "ETH",
    nativeDecimals: 18,
    mainnet: {
      network: Network.BASE_MAINNET,
      rpcSuffix: "base-mainnet",
      explorer: "https://basescan.org",
    },
    testnet: {
      network: Network.BASE_SEPOLIA,
      rpcSuffix: "base-sepolia",
      explorer: "https://sepolia.basescan.org",
    },
    color: 0x0052ff,
    derivationPath: EVM_PATH,
  },
  zksync: {
    id: "zksync",
    name: "zkSync",
    type: "evm",
    nativeToken: "ETH",
    nativeDecimals: 18,
    mainnet: {
      network: Network.ZKSYNC_MAINNET,
      rpcSuffix: "zksync-mainnet",
      explorer: "https://explorer.zksync.io",
    },
    testnet: {
      network: Network.ZKSYNC_SEPOLIA,
      rpcSuffix: "zksync-sepolia",
      explorer: "https://sepolia.explorer.zksync.io",
    },
    color: 0x8c8dfc,
    derivationPath: EVM_PATH,
  },
  avalanche: {
    id: "avalanche",
    name: "Avalanche",
    type: "evm",
    nativeToken: "AVAX",
    nativeDecimals: 18,
    mainnet: {
      network: Network.AVAX_MAINNET,
      rpcSuffix: "avax-mainnet",
      explorer: "https://snowtrace.io",
    },
    testnet: {
      network: Network.AVAX_FUJI,
      rpcSuffix: "avax-fuji",
      explorer: "https://testnet.snowtrace.io",
    },
    color: 0xe84142,
    derivationPath: EVM_PATH,
  },
};

export const CHAIN_IDS = Object.keys(CHAINS);

/** Everyday spellings people type instead of the full chain id. */
const CHAIN_ALIASES: Record<string, string> = {
  btc: "bitcoin",
  bit: "bitcoin",
  btc_testnet: "bitcoin",
  ltc: "litecoin",
  lite: "litecoin",
  eth: "ethereum",
  ether: "ethereum",
  erc20: "ethereum",
  sol: "solana",
  trx: "tron",
  tronix: "tron",
  matic: "polygon",
  pol: "polygon",
  arb: "arbitrum",
  op: "optimism",
  avax: "avalanche",
  zk: "zksync",
  zks: "zksync",
};

/**
 * Resolve user input to a chain id. Accepts the id itself, an alias
 * (`ltc`, `eth`, `matic`) or a display name (`Litecoin`, `Polygon`) and ignores
 * case. Returns null when nothing matches.
 */
export function resolveChainId(
  input: string | undefined | null,
): string | null {
  if (!input) return null;

  const raw = input.trim().toLowerCase().replace(/^\$/, "");
  if (!raw) return null;

  if (raw in CHAINS) return raw;

  const alias = CHAIN_ALIASES[raw];
  if (alias && alias in CHAINS) return alias;

  // Match a display name such as "litecoin" or "polygon".
  const byName = CHAIN_IDS.find((id) => CHAINS[id]!.name.toLowerCase() === raw);
  if (byName) return byName;

  // Match a native ticker such as "ltc" (alias map above wins first).
  const byTicker = CHAIN_IDS.find(
    (id) => CHAINS[id]!.nativeToken.toLowerCase() === raw,
  );
  return byTicker ?? null;
}

export function getChain(id: string): ChainConfig {
  const chain = CHAINS[id];
  if (!chain) throw new Error(`Unknown chain: ${id}`);
  return chain;
}

export function supportsTestnet(chainId: string): boolean {
  return getChain(chainId).testnet !== null;
}

/** Network config, or null when the chain is not available on that network. */
export function getNetworkConfig(
  chainId: string,
  isTestnet: boolean,
): ChainNetwork | null {
  const chain = getChain(chainId);
  return isTestnet ? chain.testnet : chain.mainnet;
}

/** Network config that throws a user-safe error when the network is missing. */
export function requireNetwork(
  chainId: string,
  isTestnet: boolean,
): ChainNetwork {
  const net = getNetworkConfig(chainId, isTestnet);
  if (!net) {
    const chain = getChain(chainId);
    throw new Error(
      `${chain.name} is only available on mainnet right now. Switch with /network mainnet.`,
    );
  }
  return net;
}

/**
 * Chains that can actually move funds on the given network. Used by wallet
 * creation, balance views and the deposit poller so testnet-only gaps
 * (e.g. Litecoin testnet) never produce dead addresses.
 */
export function getSupportedChainIds(isTestnet: boolean): string[] {
  return CHAIN_IDS.filter((chainId) => !isTestnet || supportsTestnet(chainId));
}

function withExplorerPath(explorer: string, path: string): string {
  // Solana explorers keep the cluster in a query string, so the path has to be
  // inserted before it (`https://solscan.io?cluster=devnet`).
  const queryIndex = explorer.indexOf("?");
  if (queryIndex === -1) return `${explorer}${path}`;
  const base = explorer.slice(0, queryIndex);
  const query = explorer.slice(queryIndex);
  return `${base}${path}${query}`;
}

export function getExplorerTxUrl(
  chainId: string,
  txHash: string,
  isTestnet: boolean,
): string {
  const net = getNetworkConfig(chainId, isTestnet);
  if (!net) return "";
  if (chainId === "tron") {
    return `${net.explorer}/#/transaction/${txHash}`;
  }
  return withExplorerPath(net.explorer, `/tx/${txHash}`);
}

export function getExplorerAddressUrl(
  chainId: string,
  address: string,
  isTestnet: boolean,
): string {
  const net = getNetworkConfig(chainId, isTestnet);
  if (!net) return "";

  if (chainId === "tron") {
    return `${net.explorer}/#/address/${address}`;
  }
  if (chainId === "solana") {
    return withExplorerPath(net.explorer, `/account/${address}`);
  }
  return withExplorerPath(net.explorer, `/address/${address}`);
}

/** Human label for a network, e.g. `Ethereum Sepolia`. */
export function networkDisplayName(
  chainId: string,
  isTestnet: boolean,
): string {
  const chain = getChain(chainId);
  return isTestnet ? `${chain.name} testnet` : chain.name;
}
