import {
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type GuildMember,
} from "discord.js";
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
import { v2, v2Ephemeral } from "../components/ui.js";
import { BRAND, PREFIX } from "../../utils/constants.js";
import { isOwner, ownerDeniedMessage } from "../../utils/owners.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("owner")
  .setDescription("Bot owner tools")
  // Hidden from regular members; owner IDs are still checked at runtime.
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub.setName("help").setDescription("List owner commands"),
  )
  .addSubcommand((sub) => sub.setName("stats").setDescription("Bot-wide stats"))
  .addSubcommand((sub) =>
    sub
      .setName("ban")
      .setDescription("Ban a user from using Cryply")
      .addUserOption((opt) =>
        opt.setName("user").setDescription("Who to ban").setRequired(true),
      )
      .addStringOption((opt) =>
        opt.setName("reason").setDescription("Why").setMaxLength(200),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("unban")
      .setDescription("Unban a user")
      .addUserOption((opt) =>
        opt.setName("user").setDescription("Who to unban").setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("balanceof")
      .setDescription("Look up a user's internal balances")
      .addUserOption((opt) =>
        opt.setName("user").setDescription("The user").setRequired(true),
      )
      .addStringOption((opt) =>
        opt
          .setName("chain")
          .setDescription("Limit to one chain")
          .addChoices(
            { name: "bitcoin", value: "bitcoin" },
            { name: "litecoin", value: "litecoin" },
            { name: "ethereum", value: "ethereum" },
            { name: "solana", value: "solana" },
            { name: "tron", value: "tron" },
            { name: "polygon", value: "polygon" },
            { name: "arbitrum", value: "arbitrum" },
            { name: "optimism", value: "optimism" },
            { name: "base", value: "base" },
            { name: "zksync", value: "zksync" },
            { name: "avalanche", value: "avalanche" },
          ),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("broadcast")
      .setDescription("DM every known user")
      .addStringOption((opt) =>
        opt
          .setName("message")
          .setDescription("What to send")
          .setRequired(true)
          .setMaxLength(1000),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("logchannel")
      .setDescription("Set or clear the guild log channel")
      .addChannelOption((opt) =>
        opt
          .setName("channel")
          .setDescription("Leave empty and use off:true to clear"),
      )
      .addBooleanOption((opt) =>
        opt.setName("off").setDescription("Clear the log channel"),
      ),
  );

function ownerHelpCard() {
  return brandCard()
    .setTitle("Owner tools")
    .setDescription(
      "Restricted to IDs listed in `OWNER_IDS`. These commands are hidden from other members.",
    )
    .addFields(
      { label: "Help", value: "`/owner help` or `$ownerhelp`" },
      {
        label: "Stats",
        value: "`/owner stats` — users, wallets, transactions, guilds, uptime",
      },
      {
        label: "Ban / unban",
        value: "`/owner ban user reason:` / `/owner unban user:`",
      },
      { label: "Balance lookup", value: "`/owner balanceof user: [chain:]`" },
      { label: "Broadcast", value: "`/owner broadcast message:`" },
      {
        label: "Log channel",
        value: "`/owner logchannel channel:` or `off:true`",
      },
      {
        label: "Prefix",
        value: `\`${PREFIX}owner stats\`, \`${PREFIX}ownerhelp\``,
      },
    )
    .setFooter(`${BRAND.name} | owner only`);
}

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!isOwner(interaction.user.id)) {
    await interaction.reply(v2Ephemeral(errorCard(ownerDeniedMessage())));
    return;
  }

  const sub = interaction.options.getSubcommand();
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const client = interaction.client;

  switch (sub) {
    case "help":
      await interaction.editReply(v2(ownerHelpCard()));
      return;

    case "stats": {
      const stats = await getOwnerStats(client);
      const uptimeMinutes = Math.floor((client.uptime ?? 0) / 60_000);
      const uptime =
        uptimeMinutes >= 1440
          ? `${Math.floor(uptimeMinutes / 1440)}d ${Math.floor((uptimeMinutes % 1440) / 60)}h`
          : uptimeMinutes >= 60
            ? `${Math.floor(uptimeMinutes / 60)}h ${uptimeMinutes % 60}m`
            : `${uptimeMinutes}m`;

      await interaction.editReply(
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
              { label: "Chains", value: `**${stats.balances}**` },
              { label: "Uptime", value: uptime },
            ],
            footer: `${BRAND.name} | owner only`,
          }),
        ),
      );
      return;
    }

    case "ban": {
      const target = interaction.options.getUser("user", true);
      const reason = interaction.options.getString("reason") ?? undefined;

      if (target.id === interaction.user.id) {
        await interaction.editReply(v2(errorCard("You can't ban yourself.")));
        return;
      }

      await banUser(target.id, interaction.user.id, reason);
      await interaction.editReply(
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
      return;
    }

    case "unban": {
      const target = interaction.options.getUser("user", true);
      await unbanUser(target.id, interaction.user.id);
      await interaction.editReply(
        v2(
          successCard(
            "User unbanned",
            `**${target.username}** can use ${BRAND.name} again.`,
          ),
        ),
      );
      return;
    }

    case "balanceof": {
      const target = interaction.options.getUser("user", true);
      const chainId = interaction.options.getString("chain") ?? undefined;
      const isTestnet = false;
      const { found, entries } = await getUserBalances(
        target.id,
        isTestnet,
        chainId,
      );

      if (!found) {
        await interaction.editReply(
          v2(errorCard(`No account for **${target.username}**.`)),
        );
        return;
      }

      const card = balancesCard({ balances: entries, isTestnet }).setTitle(
        `Balance | ${target.username}`,
      );
      if (entries.length === 0) {
        card.addFields({ label: "Balances", value: "Nothing on mainnet." });
      }
      await interaction.editReply(v2(card));
      return;
    }

    case "broadcast": {
      const message = interaction.options.getString("message", true);
      const payload = v2(
        brandCard()
          .setTitle("Announcement")
          .setDescription(message)
          .setFooter(`Broadcast from ${BRAND.name}`),
      );

      const { sent, failed } = await broadcastToUsers(
        client,
        payload,
        interaction.user.id,
      );
      await interaction.editReply(
        v2(
          successCard(
            "Broadcast sent",
            `Delivered to **${sent}** users. Failed for **${failed}** (DMs closed).`,
          ),
        ),
      );
      return;
    }

    case "logchannel": {
      const guild = interaction.guild as GuildMember["guild"] | null;
      if (!guild) {
        await interaction.editReply(v2(errorCard("Run this in a server.")));
        return;
      }

      const channel = interaction.options.getChannel("channel");
      const off = interaction.options.getBoolean("off") ?? false;

      if (!channel && !off) {
        await interaction.editReply(
          v2(errorCard("Pick a channel, or pass `off:true` to clear it.")),
        );
        return;
      }

      await setLogChannel(guild.id, off ? null : channel!.id);
      await interaction.editReply(
        v2(
          successCard(
            off ? "Log channel cleared" : "Log channel set",
            off
              ? "Deposit and withdrawal logs will no longer be posted."
              : `Logs will be posted in <#${channel!.id}>.`,
          ),
        ),
      );
      return;
    }

    default:
      await interaction.editReply(v2(ownerHelpCard()));
  }
}

export default { data, execute } satisfies BotCommand;
