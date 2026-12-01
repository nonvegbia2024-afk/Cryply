import { prisma } from "../database/client.js";
import * as userRepo from "../database/repositories/user.repo.js";
import * as txRepo from "../database/repositories/transaction.repo.js";
import * as configRepo from "../database/repositories/config.repo.js";
import { CHAIN_IDS, getChain } from "../blockchain/chains.js";
import { logSecurityEvent } from "../utils/security.js";
import { logger } from "../utils/logger.js";
import type { Client } from "discord.js";

export interface OwnerStats {
  users: number;
  wallets: number;
  transactions: number;
  tips: number;
  deposits: number;
  withdrawals: number;
  banned: number;
  guilds: number;
  balances: number;
}

export async function getOwnerStats(client: Client): Promise<OwnerStats> {
  const [users, wallets, transactions, tips, deposits, withdrawals, banned] =
    await Promise.all([
      prisma.user.count(),
      prisma.wallet.count(),
      prisma.transaction.count(),
      prisma.transaction.count({ where: { type: "tip" } }),
      prisma.transaction.count({ where: { type: "deposit" } }),
      prisma.transaction.count({ where: { type: "withdraw" } }),
      prisma.bannedUser.count(),
    ]);

  return {
    users,
    wallets,
    transactions,
    tips,
    deposits,
    withdrawals,
    banned,
    guilds: client.guilds.cache.size,
    balances: CHAIN_IDS.length,
  };
}

export async function banUser(
  targetId: string,
  byId: string,
  reason?: string,
): Promise<void> {
  await configRepo.banUser(targetId, byId, reason);
  logSecurityEvent({
    type: "USER_BANNED",
    discordId: targetId,
    extra: { bannedBy: byId, ...(reason ? { reason } : {}) },
  });
  logger.warn({ bannedUser: targetId, bannedBy: byId, reason }, "User banned");
}

export async function unbanUser(targetId: string, byId: string): Promise<void> {
  await configRepo.unbanUser(targetId);
  logSecurityEvent({
    type: "USER_UNBANNED",
    discordId: targetId,
    extra: { unbannedBy: byId },
  });
  logger.warn({ unbannedUser: targetId, unbannedBy: byId }, "User unbanned");
}

export interface OwnerBalanceEntry {
  chainId: string;
  amount: string;
  decimals: number;
  symbol: string;
}

/** Internal balances for one user, per chain. */
export async function getUserBalances(
  discordId: string,
  isTestnet: boolean,
  chainId?: string,
): Promise<{ found: boolean; entries: OwnerBalanceEntry[] }> {
  const user = await userRepo.getUser(discordId);
  if (!user) return { found: false, entries: [] };

  const chains = chainId && CHAIN_IDS.includes(chainId) ? [chainId] : CHAIN_IDS;
  const entries: OwnerBalanceEntry[] = [];

  for (const id of chains) {
    const chain = getChain(id);
    const balance = await txRepo.getUserBalance(
      user.id,
      id,
      "native",
      isTestnet,
    );
    if (balance > 0n || chainId) {
      entries.push({
        chainId: id,
        amount: balance.toString(),
        decimals: chain.nativeDecimals,
        symbol: chain.nativeToken,
      });
    }
  }

  return { found: true, entries };
}

/** DMs every known user. Returns delivery counts. */
export async function broadcastToUsers(
  client: Client,
  payload: unknown,
  senderLabel: string,
): Promise<{ sent: number; failed: number }> {
  const users = await prisma.user.findMany({ select: { discordId: true } });
  let sent = 0;
  let failed = 0;

  for (const entry of users) {
    try {
      const user = await client.users.fetch(entry.discordId);
      await user.send(payload as Parameters<typeof user.send>[0]);
      sent++;
    } catch {
      failed++;
    }
  }

  logger.info({ senderLabel, delivered: sent, failed }, "Broadcast sent");
  return { sent, failed };
}

export async function setLogChannel(
  guildId: string,
  channelId: string | null,
): Promise<void> {
  await configRepo.setLogChannel(guildId, channelId);
}
