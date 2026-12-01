import { getChain, CHAIN_IDS } from "../blockchain/chains.js";
import * as alchemyApi from "../blockchain/alchemy.js";
import { getSolBalance, getSplTokenBalance } from "../blockchain/solana.js";
import { getUtxoBalance } from "../blockchain/utxo.js";
import { getTronAccount } from "../blockchain/tron.js";
import { getTokensForChain } from "../blockchain/tokens.js";
import { logger } from "../utils/logger.js";
import * as txRepo from "../database/repositories/transaction.repo.js";

export interface TokenBalance {
  /** `native` or the token contract / mint address. */
  token: string;
  symbol: string;
  amount: string;
  decimals: number;
}

/** Native balance plus every supported token balance, read straight from chain. */
export async function getOnChainBalances(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<TokenBalance[]> {
  const chain = getChain(chainId);
  const balances: TokenBalance[] = [];

  const native =
    chain.type === "solana"
      ? await getSolBalance(address, isTestnet)
      : chain.type === "utxo"
        ? await getUtxoBalance(chainId, address, isTestnet)
        : chain.type === "tron"
          ? (
              await getTronAccount(chainId, address, isTestnet)
            ).balance.toString()
          : await alchemyApi.getBalance(chainId, address, isTestnet);

  balances.push({
    token: "native",
    symbol: chain.nativeToken,
    amount: native,
    decimals: chain.nativeDecimals,
  });

  if (chain.type === "evm") {
    try {
      const tokenBalances = await alchemyApi.getTokenBalances(
        chainId,
        address,
        isTestnet,
      );
      for (const entry of tokenBalances) {
        const meta = await alchemyApi.getTokenMetadata(
          chainId,
          entry.contractAddress,
          isTestnet,
        );
        if (!meta.symbol) continue;
        balances.push({
          token: entry.contractAddress.toLowerCase(),
          symbol: meta.symbol,
          amount: entry.balance,
          decimals: meta.decimals ?? 18,
        });
      }
    } catch (err) {
      logger.warn({ err, chainId }, "Token balance lookup failed");
    }
    return balances;
  }

  if (chain.type === "tron") {
    const account = await getTronAccount(chainId, address, isTestnet);
    for (const token of getTokensForChain("tron")) {
      const raw = account.trc20[token.contractAddress];
      if (!raw || raw === 0n) continue;
      balances.push({
        token: token.contractAddress,
        symbol: token.symbol,
        amount: raw.toString(),
        decimals: token.decimals,
      });
    }
    return balances;
  }

  if (chain.type === "solana") {
    for (const token of getTokensForChain("solana")) {
      try {
        const raw = await getSplTokenBalance(
          address,
          token.contractAddress,
          isTestnet,
        );
        if (raw === "0") continue;
        balances.push({
          token: token.contractAddress,
          symbol: token.symbol,
          amount: raw,
          decimals: token.decimals,
        });
      } catch (err) {
        logger.warn(
          { err, chainId, token: token.symbol },
          "SPL balance lookup failed",
        );
      }
    }
  }

  return balances;
}

export interface InternalBalance {
  chainId: string;
  /** `native` or the token contract / mint address. */
  token: string;
  symbol: string;
  amount: string;
  decimals: number;
}

/**
 * Everything a user can spend from their Cryply balance: native coin plus every
 * supported token (USDT, USDC, ...) on each chain, skipping zeros.
 *
 * Internal balances are keyed by chain + token, so USDT on Tron and USDT on
 * Ethereum are separate rows — same as on-chain.
 */
export async function getInternalBalances(
  userId: string,
  isTestnet: boolean,
  options: { chainIds?: string[]; includeZero?: boolean } = {},
): Promise<InternalBalance[]> {
  const chainIds = options.chainIds ?? CHAIN_IDS;
  const entries: InternalBalance[] = [];

  for (const chainId of chainIds) {
    if (!CHAIN_IDS.includes(chainId)) continue;
    const chain = getChain(chainId);

    const native = await txRepo.getUserBalance(
      userId,
      chainId,
      "native",
      isTestnet,
    );
    if (native > 0n || options.includeZero) {
      entries.push({
        chainId,
        token: "native",
        symbol: chain.nativeToken,
        amount: native.toString(),
        decimals: chain.nativeDecimals,
      });
    }

    for (const token of getTokensForChain(chainId)) {
      const balance = await txRepo.getUserBalance(
        userId,
        chainId,
        token.contractAddress,
        isTestnet,
      );
      if (balance > 0n || options.includeZero) {
        entries.push({
          chainId,
          token: token.contractAddress,
          symbol: token.symbol,
          amount: balance.toString(),
          decimals: token.decimals,
        });
      }
    }
  }

  return entries;
}
