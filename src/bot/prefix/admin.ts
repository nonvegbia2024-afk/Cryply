/**
 * Admin commands for Cryply.
 *
 * Usage: $admin <subcommand> [args]
 *
 * Subcommands:
 *   ban @user [reason]          — Ban a user from using the bot
 *   unban @user                 — Unban a user
 *   balanceof @user [chain]     — View a user's internal balance
 *   broadcast <message>         — DM all known users
 *   logchannel [#channel|off]   — Set or clear the log channel
 *   stats                       — Show bot-wide stats
 *   config                      — View this guild's config
 *
 * Only guild admins (Manage Server) or users with the configured admin role
 * can run these commands.
 */

import {
  type Message,
  PermissionFlagsBits,
  type TextChannel,
} from "discord.js";
import { CHAIN_IDS, getChain } from "../../blockchain/chains.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import * as txRepo from "../../database/repositories/transaction.repo.js";
import * as configRepo from "../../database/repositories/config.repo.js";
import { prisma } from "../../database/client.js";
import { formatTokenAmount } from "../../utils/format.js";
import {
  balancesCard,
  brandCard,
  errorCard,
  statsCard,
  successCard,
} from "../components/cards.js";
import { COLORS, PREFIX, BRAND } from "../../utils/constants.js";
import { v2 } from "../components/ui.js";
import { logSecurityEvent } from "../../utils/security.js";
import { logger } from "../../utils/logger.js";

const ADMIN_HELP =
  "**Ban a user** `$admin ban @user [reason]`\n" +
  "**Unban a user** `$admin unban @user`\n" +
  "**View a balance** `$admin balanceof @user [chain]`\n" +
  "**Broadcast** `$admin broadcast <message>`\n" +
  "**Set log channel** `$admin logchannel #channel`\n" +
  "**Clear log channel** `$admin logchannel off`\n" +
  "**Stats** `$admin stats`\n" +
  "**Guild config** `$admin config`";

async function isAdmin(message: Message): Promise<boolean> {
  if (!message.guild) return false;

  const member = message.member;
  if (!member) return false;

  // Guild admins always have access
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;

  // Check configured admin role
  const cfg = await configRepo.getGuildConfig(message.guild.id);
  if (cfg?.adminRoleId && member.roles.cache.has(cfg.adminRoleId)) return true;

  return false;
}

export async function handleAdminCommand(
  message: Message,
  args: string[],
): Promise<void> {
  if (!(await isAdmin(message))) {
    await message.reply(
      v2(
        errorCard(
          "You need **Manage Server** permission to use admin commands.",
        ),
      ),
    );
    return;
  }

  const sub = args[0]?.toLowerCase();

  switch (sub) {
    case "ban":
      return adminBan(message, args.slice(1));
    case "unban":
      return adminUnban(message, args.slice(1));
    case "balanceof":
      return adminBalanceof(message, args.slice(1));
    case "broadcast":
      return adminBroadcast(message, args.slice(1));
    case "logchannel":
      return adminLogchannel(message, args.slice(1));
    case "stats":
      return adminStats(message);
    case "config":
      return adminConfig(message);
    default:
      await message.reply(
        v2(brandCard().setTitle("Admin commands").setDescription(ADMIN_HELP)),
      );
  }
}

// ---------------------------------------------------------------------------

async function adminBan(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(
      v2(
        errorCard("Mention a user to ban. Usage: `$admin ban @user [reason]`"),
      ),
    );
    return;
  }
  if (target.id === message.author.id) {
    await message.reply(v2(errorCard("You can't ban yourself.")));
    return;
  }

  const reasonParts = args.filter((a) => !a.match(/^<@!?\d+>$/));
  const reason = reasonParts.join(" ") || undefined;

  await configRepo.banUser(target.id, message.author.id, reason);

  logSecurityEvent({
    type: "USER_BANNED",
    discordId: target.id,
    extra: {
      bannedBy: message.author.id,
      ...(reason ? { reason } : {}),
    },
  });
  logger.warn(
    { bannedUser: target.id, bannedBy: message.author.id, reason },
    "User banned",
  );

  await message.reply(
    v2(
      successCard(
        "User banned",
        `**${target.username}** has been banned from using Cryply.` +
          (reason ? `\nReason: ${reason}` : ""),
      ),
    ),
  );

  // Notify the banned user
  try {
    await target.send(
      v2(
        errorCard(
          `You have been banned from using **${BRAND.name}** in **${message.guild?.name ?? "a server"}**.` +
            (reason ? `\nReason: ${reason}` : ""),
        ),
      ),
    );
  } catch {
    // DMs disabled
  }
}

async function adminUnban(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(
      v2(errorCard("Mention a user to unban. Usage: `$admin unban @user`")),
    );
    return;
  }

  const result = await configRepo.unbanUser(target.id);
  if (!result) {
    await message.reply(v2(errorCard(`**${target.username}** is not banned.`)));
    return;
  }

  logSecurityEvent({
    type: "USER_UNBANNED",
    discordId: target.id,
    extra: { unbannedBy: message.author.id },
  });
  logger.info(
    { unbannedUser: target.id, unbannedBy: message.author.id },
    "User unbanned",
  );

  await message.reply(
    v2(
      successCard(
        "User unbanned",
        `**${target.username}** can now use Cryply again.`,
      ),
    ),
  );
}

async function adminBalanceof(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(
      v2(errorCard("Mention a user. Usage: `$admin balanceof @user [chain]`")),
    );
    return;
  }

  const chainArg = args.find((a) => !a.match(/^<@!?\d+>$/))?.toLowerCase();
  const network = await userRepo.getUserNetwork(message.author.id);
  const isTestnet = network === "testnet";

  const user = await userRepo.getUser(target.id);
  if (!user) {
    await message.reply(
      v2(errorCard(`No account found for **${target.username}**.`)),
    );
    return;
  }

  const chains = chainArg ? [chainArg] : CHAIN_IDS;
  const entries: Array<{
    chainId: string;
    amount: string;
    decimals: number;
    symbol: string;
  }> = [];

  for (const chainId of chains) {
    if (!CHAIN_IDS.includes(chainId)) continue;
    const chain = getChain(chainId);
    const bal = await txRepo.getUserBalance(
      user.id,
      chainId,
      "native",
      isTestnet,
    );
    if (bal > 0n || chainArg) {
      entries.push({
        chainId,
        amount: bal.toString(),
        decimals: chain.nativeDecimals,
        symbol: chain.nativeToken,
      });
    }
  }

  const card = balancesCard({ balances: entries, isTestnet }).setTitle(
    `Balance | ${target.username}`,
  );

  if (entries.length === 0) {
    card.addFields({ label: "Balances", value: "No balances found." });
  }

  await message.reply(v2(card));
}

async function adminBroadcast(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) {
    await message.reply(
      v2(errorCard("Provide a message. Usage: `$admin broadcast <message>`")),
    );
    return;
  }

  const allUsers = await prisma.user.findMany({ select: { discordId: true } });
  let sent = 0;
  let failed = 0;

  const broadcastCard = brandCard()
    .setTitle("Announcement")
    .setDescription(text)
    .setFooter(
      `Broadcast from ${message.guild?.name ?? `${BRAND.name} admin`} | ${BRAND.name}`,
    );

  for (const u of allUsers) {
    try {
      const user = await message.client.users.fetch(u.discordId);
      await user.send(v2(broadcastCard));
      sent++;
    } catch {
      failed++;
    }
  }

  logger.info(
    {
      sentBy: message.author.id,
      delivered: sent,
      failed,
      guild: message.guild?.id,
    },
    "Broadcast sent",
  );

  await message.reply(
    v2(
      successCard(
        "Broadcast sent",
        `Delivered to **${sent}** users. Failed for **${failed}** (DMs disabled).`,
      ),
    ),
  );
}

async function adminLogchannel(
  message: Message,
  args: string[],
): Promise<void> {
  if (!message.guild) {
    await message.reply(v2(errorCard("This command requires a server.")));
    return;
  }

  const arg = args[0]?.toLowerCase();

  if (arg === "off" || arg === "none" || arg === "disable") {
    await configRepo.setLogChannel(message.guild.id, null);
    await message.reply(
      v2(
        successCard(
          "Log channel disabled",
          `${BRAND.name} will no longer log activity to a channel.`,
        ),
      ),
    );
    return;
  }

  const mentioned = message.mentions.channels.first() as
    | TextChannel
    | undefined;
  if (!mentioned) {
    await message.reply(
      v2(
        errorCard(
          "Mention a channel or use `off`.\nUsage: `$admin logchannel #channel` or `$admin logchannel off`",
        ),
      ),
    );
    return;
  }

  await configRepo.setLogChannel(message.guild.id, mentioned.id);
  await message.reply(
    v2(
      successCard(
        "Log channel set",
        `All ${BRAND.name} activity will be logged to ${mentioned}.`,
      ),
    ),
  );
}

async function adminStats(message: Message): Promise<void> {
  const userCount = await prisma.user.count();
  const walletCount = await prisma.wallet.count();
  const mainnetTxCount = await prisma.transaction.count({
    where: { isTestnet: false },
  });
  const testnetTxCount = await prisma.transaction.count({
    where: { isTestnet: true },
  });
  const tipCount = await prisma.transaction.count({ where: { type: "tip" } });
  const depositCount = await prisma.transaction.count({
    where: { type: "deposit" },
  });
  const withdrawCount = await prisma.transaction.count({
    where: { type: "withdraw" },
  });
  const banCount = await prisma.bannedUser.count();

  await message.reply(
    v2(
      statsCard({
        title: `${BRAND.name} stats`,
        fields: [
          { label: "Users", value: `**${userCount.toLocaleString()}**` },
          { label: "Wallets", value: `**${walletCount.toLocaleString()}**` },
          { label: "Banned", value: `**${banCount.toLocaleString()}**` },
          {
            label: "Mainnet txns",
            value: `**${mainnetTxCount.toLocaleString()}**`,
          },
          {
            label: "Testnet txns",
            value: `**${testnetTxCount.toLocaleString()}**`,
          },
          { label: "Tips", value: `**${tipCount.toLocaleString()}**` },
          { label: "Deposits", value: `**${depositCount.toLocaleString()}**` },
          {
            label: "Withdrawals",
            value: `**${withdrawCount.toLocaleString()}**`,
          },
        ],
        footer: BRAND.name,
      }),
    ),
  );
}

async function adminConfig(message: Message): Promise<void> {
  if (!message.guild) {
    await message.reply(v2(errorCard("This command requires a server.")));
    return;
  }

  const cfg = await configRepo.getGuildConfig(message.guild.id);

  const logChannel = cfg?.logChannelId ? `<#${cfg.logChannelId}>` : "Not set";
  const adminRole = cfg?.adminRoleId
    ? `<@&${cfg.adminRoleId}>`
    : "Not set (Manage Server only)";

  await message.reply(
    v2(
      brandCard()
        .setColor(COLORS.brand)
        .setTitle(`Guild config | ${message.guild.name}`)
        .addFields(
          { label: "Log channel", value: logChannel },
          { label: "Admin role", value: adminRole },
          { label: "Prefix", value: `\`${PREFIX}\`` },
        )
        .setFooter(BRAND.name),
    ),
  );
}
