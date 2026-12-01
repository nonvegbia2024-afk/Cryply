/**
 * Owner commands — prefix side.
 *
 * Usage: $owner <subcommand> [args]   or   $ownerhelp
 *
 * Only Discord IDs listed in OWNER_IDS can run these. Everyone else gets an
 * error card and the command is not advertised anywhere public.
 */

import { type Message, type TextChannel } from "discord.js";
import {
  banUser,
  broadcastToUsers,
  getOwnerStats,
  getUserBalances,
  setLogChannel,
  unbanUser,
} from "../../core/owner.service.js";
import {
  balancesCard,
  brandCard,
  errorCard,
  statsCard,
  successCard,
} from "../components/cards.js";
import { v2 } from "../components/ui.js";
import { BRAND, PREFIX } from "../../utils/constants.js";
import { isOwner, ownerDeniedMessage } from "../../utils/owners.js";

function ownerHelpCard() {
  return brandCard()
    .setTitle("Owner tools")
    .setDescription(
      "Restricted to IDs listed in `OWNER_IDS`. Hidden from everyone else.",
    )
    .addFields(
      { label: "Help", value: `\`${PREFIX}ownerhelp\`` },
      {
        label: "Stats",
        value: `\`${PREFIX}owner stats\` — users, wallets, transactions, guilds, uptime`,
      },
      {
        label: "Ban / unban",
        value: `\`${PREFIX}owner ban @user [reason]\`\n\`${PREFIX}owner unban @user\``,
      },
      {
        label: "Balance lookup",
        value: `\`${PREFIX}owner balanceof @user [chain]\``,
      },
      {
        label: "Broadcast",
        value: `\`${PREFIX}owner broadcast <message>\``,
      },
      {
        label: "Log channel",
        value: `\`${PREFIX}owner logchannel #channel\` or \`${PREFIX}owner logchannel off\``,
      },
    )
    .setFooter(`${BRAND.name} | owner only`);
}

async function ownerStats(message: Message): Promise<void> {
  const stats = await getOwnerStats(message.client);
  const minutes = Math.floor((message.client.uptime ?? 0) / 60_000);
  const uptime =
    minutes >= 1440
      ? `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`
      : minutes >= 60
        ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
        : `${minutes}m`;

  await message.reply(
    v2(
      statsCard({
        title: `${BRAND.name} owner stats`,
        fields: [
          { label: "Users", value: `**${stats.users}**` },
          { label: "Wallets", value: `**${stats.wallets}**` },
          { label: "Transactions", value: `**${stats.transactions}**` },
          { label: "Tips", value: `**${stats.tips}**` },
          { label: "Deposits", value: `**${stats.deposits}**` },
          { label: "Withdrawals", value: `**${stats.withdrawals}**` },
          { label: "Banned", value: `**${stats.banned}**` },
          { label: "Guilds", value: `**${stats.guilds}**` },
          { label: "Uptime", value: uptime },
        ],
        footer: `${BRAND.name} | owner only`,
      }),
    ),
  );
}

async function ownerBan(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(
      v2(errorCard(`Usage: \`${PREFIX}owner ban @user [reason]\``)),
    );
    return;
  }
  if (target.id === message.author.id) {
    await message.reply(v2(errorCard("You can't ban yourself.")));
    return;
  }

  const reason =
    args
      .filter((arg) => !arg.match(/^<@!?\d+>$/))
      .join(" ")
      .trim() || undefined;

  await banUser(target.id, message.author.id, reason);

  await message.reply(
    v2(
      successCard(
        "User banned",
        `**${target.username}** can no longer use ${BRAND.name}.` +
          (reason ? `\nReason: ${reason}` : ""),
      ),
    ),
  );

  target
    .send(
      v2(
        errorCard(
          `You have been banned from using **${BRAND.name}**.` +
            (reason ? `\nReason: ${reason}` : ""),
        ),
      ),
    )
    .catch(() => {});
}

async function ownerUnban(message: Message): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(v2(errorCard(`Usage: \`${PREFIX}owner unban @user\``)));
    return;
  }

  await unbanUser(target.id, message.author.id);
  await message.reply(
    v2(
      successCard(
        "User unbanned",
        `**${target.username}** can use ${BRAND.name} again.`,
      ),
    ),
  );
}

async function ownerBalanceof(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  if (!target) {
    await message.reply(
      v2(errorCard(`Usage: \`${PREFIX}owner balanceof @user [chain]\``)),
    );
    return;
  }

  const chainId = args.find((arg) => !arg.match(/^<@!?\d+>$/))?.toLowerCase();

  const { found, entries } = await getUserBalances(target.id, false, chainId);
  if (!found) {
    await message.reply(
      v2(errorCard(`No account found for **${target.username}**.`)),
    );
    return;
  }

  const card = balancesCard({ balances: entries, isTestnet: false }).setTitle(
    `Balance | ${target.username}`,
  );
  if (entries.length === 0) {
    card.addFields({ label: "Balances", value: "Nothing on mainnet." });
  }
  await message.reply(v2(card));
}

async function ownerBroadcast(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ").trim();
  if (!text) {
    await message.reply(
      v2(errorCard(`Usage: \`${PREFIX}owner broadcast <message>\``)),
    );
    return;
  }

  const payload = v2(
    brandCard()
      .setTitle("Announcement")
      .setDescription(text)
      .setFooter(`Broadcast from ${BRAND.name}`),
  );

  const { sent, failed } = await broadcastToUsers(
    message.client,
    payload,
    message.author.id,
  );

  await message.reply(
    v2(
      successCard(
        "Broadcast sent",
        `Delivered to **${sent}** users. Failed for **${failed}** (DMs closed).`,
      ),
    ),
  );
}

async function ownerLogchannel(
  message: Message,
  args: string[],
): Promise<void> {
  if (!message.guild) {
    await message.reply(v2(errorCard("Run this in a server.")));
    return;
  }

  const arg = args[0]?.toLowerCase();
  if (!arg) {
    await message.reply(
      v2(
        errorCard(
          `Usage: \`${PREFIX}owner logchannel #channel\` or \`${PREFIX}owner logchannel off\``,
        ),
      ),
    );
    return;
  }

  if (arg === "off" || arg === "clear") {
    await setLogChannel(message.guild.id, null);
    await message.reply(
      v2(
        successCard(
          "Log channel cleared",
          "Deposit and withdrawal logs will no longer be posted.",
        ),
      ),
    );
    return;
  }

  const channel = message.mentions.channels.first() as TextChannel | undefined;
  if (!channel) {
    await message.reply(
      v2(errorCard("Mention a channel, e.g. `$owner logchannel #logs`.")),
    );
    return;
  }

  await setLogChannel(message.guild.id, channel.id);
  await message.reply(
    v2(
      successCard(
        "Log channel set",
        `Logs will be posted in <#${channel.id}>.`,
      ),
    ),
  );
}

export async function handleOwnerCommand(
  message: Message,
  args: string[],
): Promise<void> {
  if (!isOwner(message.author.id)) {
    await message.reply(v2(errorCard(ownerDeniedMessage())));
    return;
  }

  const sub = (args[0] ?? "help").toLowerCase();

  switch (sub) {
    case "help":
      return void (await message.reply(v2(ownerHelpCard())));
    case "stats":
      return ownerStats(message);
    case "ban":
      return ownerBan(message, args.slice(1));
    case "unban":
      return ownerUnban(message);
    case "balanceof":
      return ownerBalanceof(message, args.slice(1));
    case "broadcast":
      return ownerBroadcast(message, args.slice(1));
    case "logchannel":
      return ownerLogchannel(message, args.slice(1));
    default:
      return void (await message.reply(v2(ownerHelpCard())));
  }
}

export async function handleOwnerHelp(message: Message): Promise<void> {
  if (!isOwner(message.author.id)) {
    // Silent-ish: no hint that the command exists.
    await message.reply(v2(errorCard(ownerDeniedMessage())));
    return;
  }
  await message.reply(v2(ownerHelpCard()));
}
