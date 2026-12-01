/**
 * Security event logger.
 *
 * Every security event is:
 *   1. Written to pino at the appropriate level (warn/info)
 *   2. Optionally posted as a Components V2 card to all configured Discord log channels
 *
 * Call logSecurityEvent() from services and command handlers. Pass
 * discordAlert: true for events that warrant real-time visibility in log channels.
 */

import { logger } from "./logger.js";
import { formatTokenAmount } from "./format.js";

export type SecurityEventType =
  // Rate limiting
  | "RATE_LIMITED"
  | "COMMAND_SPAM"
  // Deposits
  | "DUST_DEPOSIT_IGNORED"
  | "DEPOSIT_CREDITED"
  | "LARGE_DEPOSIT"
  // Withdrawals
  | "WITHDRAWAL_COMPLETED"
  | "WITHDRAWAL_FAILED"
  | "LARGE_WITHDRAWAL"
  // Tips
  | "TIP_BURST_DETECTED"
  // Admin actions
  | "USER_BANNED"
  | "USER_UNBANNED"
  // Sensitive operations
  | "PRIVATE_KEY_EXPORT";

export interface SecurityEventData {
  type: SecurityEventType;
  discordId?: string;
  chainId?: string;
  /** Raw integer amount string */
  amount?: string;
  decimals?: number;
  tokenSymbol?: string;
  txHash?: string;
  isTestnet?: boolean;
  extra?: Record<string, string | number | boolean>;
}

const SEVERITY: Record<SecurityEventType, "warn" | "info" | "debug"> = {
  RATE_LIMITED: "info",
  COMMAND_SPAM: "warn",
  DUST_DEPOSIT_IGNORED: "debug",
  DEPOSIT_CREDITED: "info",
  LARGE_DEPOSIT: "warn",
  WITHDRAWAL_COMPLETED: "info",
  WITHDRAWAL_FAILED: "warn",
  LARGE_WITHDRAWAL: "warn",
  TIP_BURST_DETECTED: "warn",
  USER_BANNED: "warn",
  USER_UNBANNED: "info",
  PRIVATE_KEY_EXPORT: "warn",
};

const DISCORD_ALERT: Set<SecurityEventType> = new Set([
  "LARGE_DEPOSIT",
  "LARGE_WITHDRAWAL",
  "TIP_BURST_DETECTED",
  "USER_BANNED",
  "USER_UNBANNED",
  "WITHDRAWAL_COMPLETED",
  "PRIVATE_KEY_EXPORT",
]);

/** Log a security event. Automatically posts to Discord for high-value events. */
export function logSecurityEvent(
  event: SecurityEventData,
  forceDiscordAlert = false,
): void {
  const logData = {
    security: true,
    event: event.type,
    ...event,
    extra: undefined,
    ...event.extra,
  };

  const level = SEVERITY[event.type];
  if (level === "warn") {
    logger.warn(logData, `[SECURITY] ${event.type}`);
  } else if (level === "info") {
    logger.info(logData, `[SECURITY] ${event.type}`);
  } else {
    logger.debug(logData, `[SECURITY] ${event.type}`);
  }

  if (forceDiscordAlert || DISCORD_ALERT.has(event.type)) {
    // Lazy import to avoid circular deps at module load time
    void postDiscordAlert(event);
  }
}

async function postDiscordAlert(event: SecurityEventData): Promise<void> {
  try {
    const { logToAllChannels } = await import("../bot/notifications.js");
    const { securityCard } = await import("../bot/components/cards.js");

    const COLOR: Partial<Record<SecurityEventType, number>> = {
      LARGE_WITHDRAWAL: 0xff2222,
      LARGE_DEPOSIT: 0xf5a623,
      TIP_BURST_DETECTED: 0xff8800,
      USER_BANNED: 0xff0000,
      USER_UNBANNED: 0x00ff88,
      WITHDRAWAL_COMPLETED: 0x00d4aa,
      PRIVATE_KEY_EXPORT: 0xffcc00,
      COMMAND_SPAM: 0xff8800,
      RATE_LIMITED: 0xffcc00,
    };

    const TITLE: Partial<Record<SecurityEventType, string>> = {
      LARGE_WITHDRAWAL: "Large withdrawal",
      LARGE_DEPOSIT: "Large deposit",
      TIP_BURST_DETECTED: "Tip burst detected",
      USER_BANNED: "User banned",
      USER_UNBANNED: "User unbanned",
      WITHDRAWAL_COMPLETED: "Withdrawal completed",
      PRIVATE_KEY_EXPORT: "Private key export",
      COMMAND_SPAM: "Command spam",
      RATE_LIMITED: "Rate limited",
      DUST_DEPOSIT_IGNORED: "Dust deposit ignored",
      DEPOSIT_CREDITED: "Deposit credited",
    };

    const fields: { label: string; value: string }[] = [];

    if (event.discordId) {
      fields.push({
        label: "User",
        value: `<@${event.discordId}> (\`${event.discordId}\`)`,
      });
    }
    if (event.chainId) {
      const net =
        event.isTestnet === true
          ? "testnet"
          : event.isTestnet === false
            ? "mainnet"
            : "";
      fields.push({
        label: "Chain",
        value: `\`${event.chainId}\`${net ? ` (${net})` : ""}`,
      });
    }
    if (event.amount && event.decimals !== undefined && event.tokenSymbol) {
      const formatted = formatTokenAmount(event.amount, event.decimals);
      fields.push({
        label: "Amount",
        value: `\`${formatted} ${event.tokenSymbol}\``,
      });
    }
    if (event.txHash) {
      fields.push({ label: "Tx hash", value: `\`${event.txHash}\`` });
    }
    if (event.extra) {
      for (const [k, v] of Object.entries(event.extra)) {
        fields.push({ label: k, value: `\`${String(v)}\`` });
      }
    }

    await logToAllChannels([
      securityCard({
        title: TITLE[event.type] ?? event.type,
        color: COLOR[event.type] ?? 0x888888,
        fields,
      }),
    ]);
  } catch {
    // Never let a logging failure crash the caller
  }
}
