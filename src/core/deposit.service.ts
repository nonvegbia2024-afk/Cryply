import { PublicKey } from "@solana/web3.js";
import * as walletRepo from "../database/repositories/wallet.repo.js";
import * as txRepo from "../database/repositories/transaction.repo.js";
import { prisma } from "../database/client.js";
import {
  getChain,
  getExplorerTxUrl,
  getSupportedChainIds,
  requireNetwork,
} from "../blockchain/chains.js";
import { getAlchemy } from "../blockchain/alchemy.js";
import { getSolanaConnection } from "../blockchain/solana.js";
import {
  getAddressTransactions,
  txReceivedAmount,
} from "../blockchain/utxo.js";
import {
  getTronTransfers,
  getTronTrc20Transfers,
  tronAddressToHex,
} from "../blockchain/tron.js";
import {
  getTokensForChain,
  resolveTokenDecimals,
  normalizeTokenSymbol,
} from "../blockchain/tokens.js";
import { TXN_TYPES, SECURITY_LIMITS } from "../utils/constants.js";
import { formatTokenAmount } from "../utils/format.js";
import { logger } from "../utils/logger.js";
import { logSecurityEvent } from "../utils/security.js";
import type { AlchemyWebhookEvent } from "../blockchain/webhooks.js";
import { dmUser, logToAllChannels } from "../bot/notifications.js";
import { depositNoticeCard } from "../bot/components/cards.js";

const lastProcessedBlock = new Map<string, string>();

interface CreditParams {
  userId: string;
  chainId: string;
  token: string;
  tokenSymbol: string;
  rawAmount: string;
  decimals: number;
  txHash: string;
  isTestnet: boolean;
  address: string;
  source: string;
}

async function notifyDeposit(params: {
  userId: string;
  chainId: string;
  tokenSymbol: string;
  rawAmount: string;
  decimals: number;
  txHash: string;
  isTestnet: boolean;
}): Promise<void> {
  const prismaUser = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { discordId: true },
  });
  if (!prismaUser) return;

  const formatted = formatTokenAmount(params.rawAmount, params.decimals);
  const txUrl = getExplorerTxUrl(
    params.chainId,
    params.txHash,
    params.isTestnet,
  );

  await dmUser(prismaUser.discordId, [
    depositNoticeCard({
      formatted,
      tokenSymbol: params.tokenSymbol,
      chainId: params.chainId,
      txUrl,
      isTestnet: params.isTestnet,
      forUser: true,
    }),
  ]);

  // Log to all configured guild log channels
  logToAllChannels([
    depositNoticeCard({
      formatted,
      tokenSymbol: params.tokenSymbol,
      chainId: params.chainId,
      txUrl,
      isTestnet: params.isTestnet,
      forUser: false,
    }),
  ]).catch(() => {});
}

/**
 * Credits a detected on-chain deposit exactly once. Shared by the Alchemy
 * webhook and every polling provider so dust limits, duplicate protection and
 * notifications stay consistent across chains.
 */
async function creditDeposit(params: CreditParams): Promise<boolean> {
  if (BigInt(params.rawAmount) <= 0n) return false;

  const existing = await txRepo.findTransactionByTxHash({
    txHash: params.txHash,
    type: TXN_TYPES.DEPOSIT,
    chain: params.chainId,
    isTestnet: params.isTestnet,
  });
  if (existing) return false;

  // Dust filter applies to native coins only: per-chain minimums are quoted in
  // native units, so comparing token base units against them makes no sense.
  if (params.token === "native") {
    const minRaw = SECURITY_LIMITS.minDepositRaw[params.chainId];
    if (minRaw && BigInt(params.rawAmount) < BigInt(minRaw)) {
      logSecurityEvent({
        type: "DUST_DEPOSIT_IGNORED",
        chainId: params.chainId,
        amount: params.rawAmount,
        decimals: params.decimals,
        tokenSymbol: params.tokenSymbol,
        txHash: params.txHash,
        isTestnet: params.isTestnet,
        extra: { address: params.address },
      });
      return false;
    }
  }

  await txRepo.createTransaction({
    type: TXN_TYPES.DEPOSIT,
    receiverId: params.userId,
    chain: params.chainId,
    token: params.token,
    tokenSymbol: params.tokenSymbol,
    amount: params.rawAmount,
    txHash: params.txHash,
    isTestnet: params.isTestnet,
    status: "completed",
  });

  const largeRaw = SECURITY_LIMITS.largeDepositRaw[params.chainId];
  const isLarge =
    params.token === "native" &&
    Boolean(largeRaw) &&
    BigInt(params.rawAmount) >= BigInt(largeRaw!);

  logSecurityEvent({
    type: isLarge ? "LARGE_DEPOSIT" : "DEPOSIT_CREDITED",
    chainId: params.chainId,
    amount: params.rawAmount,
    decimals: params.decimals,
    tokenSymbol: params.tokenSymbol,
    txHash: params.txHash,
    isTestnet: params.isTestnet,
    extra: { address: params.address, source: params.source },
  });

  notifyDeposit({
    userId: params.userId,
    chainId: params.chainId,
    tokenSymbol: params.tokenSymbol,
    rawAmount: params.rawAmount,
    decimals: params.decimals,
    txHash: params.txHash,
    isTestnet: params.isTestnet,
  }).catch(() => {});

  logger.info(
    {
      address: params.address,
      chain: params.chainId,
      txHash: params.txHash,
      amount: params.rawAmount,
      tokenSymbol: params.tokenSymbol,
      source: params.source,
    },
    "Deposit credited",
  );

  return true;
}

export async function processWebhookDeposit(
  event: AlchemyWebhookEvent,
): Promise<{ credited: number }> {
  let credited = 0;

  for (const activity of event.event.activity) {
    const toAddress = activity.toAddress?.toLowerCase();
    if (!toAddress) continue;

    const wallet = await walletRepo.findWalletByAddress(toAddress);
    if (!wallet) continue;

    const chain = getChain(wallet.chain);
    const tokenSymbol = normalizeTokenSymbol(
      activity.asset || chain.nativeToken,
    );
    const token = activity.rawContract?.address?.toLowerCase() || "native";

    // Token amounts need the token's own decimals (USDT is 6, its host chain
    // is 18), otherwise a 10 USDT deposit would be credited as 10 * 10^12.
    const decimals = resolveTokenDecimals({
      chainId: wallet.chain,
      token,
      symbol: tokenSymbol,
      fallback: chain.nativeDecimals,
    });

    const rawAmount = activity.rawContract
      ? activity.rawContract.rawValue
      : Math.floor(activity.value * 10 ** decimals).toString();

    const created = await creditDeposit({
      userId: wallet.userId,
      chainId: wallet.chain,
      token,
      tokenSymbol,
      rawAmount,
      decimals,
      txHash: activity.hash,
      isTestnet: wallet.isTestnet,
      address: toAddress,
      source: "alchemy-webhook",
    });
    if (created) credited++;
  }

  return { credited };
}

async function pollEvmChain(
  chainId: string,
  isTestnet: boolean,
): Promise<void> {
  const wallets = await walletRepo.getWalletsByChain(chainId, isTestnet);
  if (wallets.length === 0) return;

  const alchemy = getAlchemy(chainId, isTestnet);
  const key = `${chainId}:${isTestnet}`;

  let fromBlock = lastProcessedBlock.get(key);
  if (!fromBlock) {
    const current = await alchemy.core.getBlockNumber();
    fromBlock = "0x" + Math.max(0, current - 1000).toString(16);
  }

  const currentBlockNum = await alchemy.core.getBlockNumber();
  const toBlock = "0x" + currentBlockNum.toString(16);

  if (fromBlock === toBlock) return;

  const chain = getChain(chainId);

  for (const wallet of wallets) {
    try {
      const result = await alchemy.core.getAssetTransfers({
        fromBlock,
        toBlock,
        toAddress: wallet.address,
        excludeZeroValue: true,
        category: ["external", "erc20"] as never,
        maxCount: 100,
        order: "desc" as never,
      } as never);

      for (const transfer of (
        result as unknown as { transfers: Record<string, unknown>[] }
      ).transfers) {
        const hash = transfer.hash as string;
        if (!hash) continue;

        const rawContractAddress =
          (
            transfer.rawContract as Record<string, string> | null
          )?.address?.toLowerCase() || null;
        const rawContractValue =
          (transfer.rawContract as Record<string, string> | null)?.value ||
          null;
        const floatValue = transfer.value as number | null;

        const token = rawContractAddress || "native";
        const tokenSymbol = normalizeTokenSymbol(
          (transfer.asset as string) || chain.nativeToken,
        );
        const decimals = resolveTokenDecimals({
          chainId,
          token,
          symbol: tokenSymbol,
          fallback: chain.nativeDecimals,
        });

        let rawAmount: string;
        if (rawContractValue) {
          rawAmount = BigInt(rawContractValue).toString();
        } else if (floatValue != null) {
          rawAmount = BigInt(
            Math.round(floatValue * 10 ** decimals),
          ).toString();
        } else {
          continue;
        }

        await creditDeposit({
          userId: wallet.userId,
          chainId,
          token,
          tokenSymbol,
          rawAmount,
          decimals,
          txHash: hash,
          isTestnet,
          address: wallet.address,
          source: "alchemy-poll",
        });
      }
    } catch (err) {
      logger.error(
        { err, chain: chainId, address: wallet.address },
        "EVM deposit poll failed for wallet",
      );
    }
  }

  lastProcessedBlock.set(key, toBlock);
}

async function pollSolanaChain(isTestnet: boolean): Promise<void> {
  const wallets = await walletRepo.getWalletsByChain("solana", isTestnet);
  if (wallets.length === 0) return;

  const conn = getSolanaConnection(isTestnet);
  const splTokens = getTokensForChain("solana");

  for (const wallet of wallets) {
    try {
      const pubkey = new PublicKey(wallet.address);
      const sigs = await conn.getSignaturesForAddress(pubkey, { limit: 20 });

      for (const sig of sigs) {
        if (sig.err) continue;

        const tx = await conn.getParsedTransaction(sig.signature, {
          maxSupportedTransactionVersion: 0,
        });
        if (!tx?.meta) continue;

        const accountKeys = tx.transaction.message.accountKeys;
        const walletIndex = accountKeys.findIndex(
          (k) => k.pubkey.toBase58() === wallet.address,
        );
        if (walletIndex === -1) continue;

        // Native SOL delta
        const preBalance = tx.meta.preBalances[walletIndex] ?? 0;
        const postBalance = tx.meta.postBalances[walletIndex] ?? 0;
        const delta = postBalance - preBalance;
        if (delta > 0) {
          await creditDeposit({
            userId: wallet.userId,
            chainId: "solana",
            token: "native",
            tokenSymbol: "SOL",
            rawAmount: delta.toString(),
            decimals: 9,
            txHash: sig.signature,
            isTestnet,
            address: wallet.address,
            source: "solana-poll",
          });
        }

        // SPL token deltas (USDC, USDT, ...)
        for (const token of splTokens) {
          const postBalances = (tx.meta.postTokenBalances ?? []).filter(
            (b) =>
              b.mint === token.contractAddress && b.owner === wallet.address,
          );
          if (postBalances.length === 0) continue;

          for (const postBalance of postBalances) {
            const pre = (tx.meta.preTokenBalances ?? []).find(
              (b) =>
                b.accountIndex === postBalance.accountIndex &&
                b.mint === postBalance.mint,
            );
            const net =
              BigInt(postBalance.uiTokenAmount.amount ?? 0) -
              BigInt(pre?.uiTokenAmount.amount ?? 0);
            if (net <= 0n) continue;

            await creditDeposit({
              userId: wallet.userId,
              chainId: "solana",
              token: token.contractAddress,
              tokenSymbol: token.symbol,
              rawAmount: net.toString(),
              decimals: token.decimals,
              txHash: sig.signature,
              isTestnet,
              address: wallet.address,
              source: "solana-poll",
            });
          }
        }
      }
    } catch (err) {
      logger.error(
        { err, address: wallet.address },
        "Solana deposit poll failed for wallet",
      );
    }
  }
}

async function pollUtxoChain(
  chainId: string,
  isTestnet: boolean,
): Promise<void> {
  const wallets = await walletRepo.getWalletsByChain(chainId, isTestnet);
  if (wallets.length === 0) return;

  const chain = getChain(chainId);

  for (const wallet of wallets) {
    try {
      const txs = await getAddressTransactions(
        chainId,
        wallet.address,
        isTestnet,
      );

      for (const tx of txs) {
        // Wait for one confirmation before crediting — UTXO chains reorg.
        if (!tx.status.confirmed) continue;

        const received = txReceivedAmount(tx, wallet.address);
        if (received <= 0n) continue;

        await creditDeposit({
          userId: wallet.userId,
          chainId,
          token: "native",
          tokenSymbol: chain.nativeToken,
          rawAmount: received.toString(),
          decimals: chain.nativeDecimals,
          txHash: tx.txid,
          isTestnet,
          address: wallet.address,
          source: `${chainId}-poll`,
        });
      }
    } catch (err) {
      logger.error(
        { err, chain: chainId, address: wallet.address },
        "UTXO deposit poll failed for wallet",
      );
    }
  }
}

async function pollTronChain(isTestnet: boolean): Promise<void> {
  const wallets = await walletRepo.getWalletsByChain("tron", isTestnet);
  if (wallets.length === 0) return;

  const tokens = getTokensForChain("tron");

  for (const wallet of wallets) {
    try {
      const transfers = await getTronTransfers(
        "tron",
        wallet.address,
        isTestnet,
      );
      const walletHex = tronAddressToHex(wallet.address);

      for (const tx of transfers) {
        const value = tx.raw_data.contract?.[0]?.parameter?.value;
        if (!value?.to_address || !value.amount) continue;
        if (value.owner_address === walletHex) continue; // self transfer
        if (value.to_address !== walletHex) continue;

        await creditDeposit({
          userId: wallet.userId,
          chainId: "tron",
          token: "native",
          tokenSymbol: "TRX",
          rawAmount: BigInt(value.amount).toString(),
          decimals: 6,
          txHash: tx.txID,
          isTestnet,
          address: wallet.address,
          source: "tron-poll",
        });
      }

      for (const token of tokens) {
        const tokenTxs = await getTronTrc20Transfers(
          "tron",
          wallet.address,
          token.contractAddress,
          isTestnet,
        );

        for (const tx of tokenTxs) {
          if (tx.from === wallet.address) continue; // self transfer
          await creditDeposit({
            userId: wallet.userId,
            chainId: "tron",
            token: token.contractAddress,
            tokenSymbol: token.symbol,
            rawAmount: tx.value,
            decimals: token.decimals,
            txHash: tx.transaction_id,
            isTestnet,
            address: wallet.address,
            source: "tron-poll",
          });
        }
      }
    } catch (err) {
      logger.error(
        { err, address: wallet.address },
        "Tron deposit poll failed for wallet",
      );
    }
  }
}

async function runPoll(): Promise<void> {
  for (const isTestnet of [false, true]) {
    for (const chainId of getSupportedChainIds(isTestnet)) {
      const chain = getChain(chainId);
      try {
        requireNetwork(chainId, isTestnet);
        if (chain.type === "solana") {
          await pollSolanaChain(isTestnet);
        } else if (chain.type === "utxo") {
          await pollUtxoChain(chainId, isTestnet);
        } else if (chain.type === "tron") {
          await pollTronChain(isTestnet);
        } else {
          await pollEvmChain(chainId, isTestnet);
        }
      } catch (err) {
        logger.error(
          { err, chain: chainId, isTestnet },
          "Chain deposit poll failed",
        );
      }
    }
  }
}

let pollTimer: NodeJS.Timeout | null = null;

export function startDepositPoller(intervalMs = 60_000): void {
  if (pollTimer) return;
  const tick = () => {
    runPoll().catch((err) => logger.error({ err }, "Deposit poller failed"));
  };
  tick();
  pollTimer = setInterval(tick, intervalMs);
  logger.info({ intervalMs }, "Deposit poller started");
}

export function stopDepositPoller(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
