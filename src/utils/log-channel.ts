/**
 * Central log channel.
 *
 * One Discord channel (LOG_CHANNEL in .env) receives everything the bot wants
 * an operator to see: startup, guild joins/leaves, command errors, unhandled
 * exceptions, security events, deposits and withdrawals.
 *
 * Outside Discord, nothing changes — pino still writes the full log stream.
 */

import { type Client, type TextChannel } from "discord.js";
import { Card, v2 } from "../bot/components/ui.js";
import { BRAND, COLORS } from "./constants.js";
import { logger } from "./logger.js";

export type LogLevel = "error" | "warn" | "info" | "success";

export interface LogEntry {
  level: LogLevel;
  title: string;
  description?: string;
  fields?: Array<{ label: string; value: string }>;
  /** Set to true for entries that should not ping anyone but still deserve eyes. */
  important?: boolean;
}

const LEVEL_COLOR: Record<LogLevel, number> = {
  error: COLORS.danger,
  warn: COLORS.warning,
  info: COLORS.info,
  success: COLORS.success,
};

const LEVEL_LABEL: Record<LogLevel, string> = {
  error: "Error",
  warn: "Warning",
  info: "Info",
  success: "OK",
};

let client: Client | null = null;
let channelId: string | null = null;
let cachedChannel: TextChannel | null = null;

/** Max queued entries; beyond this the oldest are dropped instead of growing forever. */
const MAX_QUEUE = 200;
type QueueItem =
  { kind: "entry"; entry: LogEntry } | { kind: "cards"; cards: Card[] };
const queue: QueueItem[] = [];
let draining = false;

export function initLogChannel(
  discordClient: Client,
  configuredChannelId: string | null,
): void {
  client = discordClient;
  channelId = configuredChannelId?.trim() || null;

  if (channelId) {
    logger.info({ channelId }, "Central log channel enabled");
  }
}

export function isLogChannelEnabled(): boolean {
  return Boolean(channelId);
}

/** Fire-and-forget. Never throws, never blocks a command. */
export function sendLog(entry: LogEntry): void {
  if (!channelId || !client) return;

  push({ kind: "entry", entry });
}

/**
 * Post already-built cards to the central channel. Used by deposit, withdrawal
 * and security logs, which render their own layout.
 */
export function sendLogCards(cards: Card[]): void {
  if (!channelId || !client || cards.length === 0) return;
  push({ kind: "cards", cards });
}

function push(item: QueueItem): void {
  queue.push(item);
  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
  void drain();
}

async function drain(): Promise<void> {
  if (draining) return;
  draining = true;

  try {
    while (queue.length > 0) {
      const item = queue.shift()!;
      if (item.kind === "entry") {
        await deliverEntry(item.entry);
      } else {
        await deliverCards(item.cards);
      }
    }
  } finally {
    draining = false;
  }
}

async function deliverCards(cards: Card[]): Promise<void> {
  try {
    const channel = await resolveChannel();
    if (!channel) return;
    await channel.send(v2(...cards));
  } catch (err) {
    logger.warn({ err }, "Failed to deliver log channel cards");
    cachedChannel = null;
  }
}

async function deliverEntry(entry: LogEntry): Promise<void> {
  try {
    const channel = await resolveChannel();
    if (!channel) return;

    const card = new Card()
      .setColor(LEVEL_COLOR[entry.level])
      .setAuthor(`${BRAND.name} | ${LEVEL_LABEL[entry.level]}`)
      .setTitle(entry.title.slice(0, 250));

    if (entry.description) {
      card.setDescription(entry.description.slice(0, 4000));
    }

    if (entry.fields?.length) {
      card.addFields(
        ...entry.fields.slice(0, 10).map((field) => ({
          label: field.label,
          value: String(field.value).slice(0, 1000),
        })),
      );
    }

    card.setFooter(
      `${BRAND.name} | ${new Date().toISOString().replace("T", " ").slice(0, 19)} UTC`,
    );

    await channel.send(v2(card));
  } catch (err) {
    // Discord hiccups must never take the bot down.
    logger.warn({ err }, "Failed to deliver log channel entry");
    cachedChannel = null;
  }
}

async function resolveChannel(): Promise<TextChannel | null> {
  if (cachedChannel) return cachedChannel;
  if (!client || !channelId) return null;

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    logger.warn({ channelId }, "LOG_CHANNEL is not a guild text channel");
    return null;
  }

  cachedChannel = channel as TextChannel;
  return cachedChannel;
}

/** Convenience wrappers. */
export function logError(
  title: string,
  err: unknown,
  extra?: Record<string, string>,
): void {
  const fields = Object.entries(extra ?? {}).map(([label, value]) => ({
    label,
    value,
  }));

  if (err instanceof Error) {
    fields.push({ label: "Message", value: err.message });
    if (err.stack) {
      fields.push({
        label: "Stack",
        value: `\`\`\`\n${err.stack.slice(0, 900)}\n\`\`\``,
      });
    }
  } else if (err !== undefined) {
    fields.push({ label: "Detail", value: String(err) });
  }

  sendLog({ level: "error", title, fields, important: true });
}
