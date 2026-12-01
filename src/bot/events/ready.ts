import { type Client, type Guild } from "discord.js";
import { BRAND } from "../../utils/constants.js";
import { commands } from "../client.js";
import { logger } from "../../utils/logger.js";
import { config } from "../../config.js";
import { logError, sendLog } from "../../utils/log-channel.js";

const startedAt = Date.now();

function guildField(guild: Guild): { label: string; value: string } {
  return {
    label: "Server",
    value: `${guild.name} (${guild.id}) | ${guild.memberCount} members`,
  };
}

export function registerEvents(client: Client): void {
  client.once("ready", async (c) => {
    logger.info(
      `${BRAND.name} is online as ${c.user.tag} - serving ${c.guilds.cache.size} guilds`,
    );

    sendLog({
      level: "success",
      title: `${BRAND.name} is online`,
      description: "Bot started and connected to Discord.",
      fields: [
        { label: "Account", value: c.user.tag },
        { label: "Servers", value: String(c.guilds.cache.size) },
        { label: "Commands", value: String(commands.size) },
        { label: "Network", value: config.defaultNetwork },
      ],
    });
  });

  client.on("guildCreate", async (guild) => {
    logger.info({ guildId: guild.id }, "Joined guild");
    sendLog({
      level: "info",
      title: "Joined a server",
      description: `Added to **${guild.name}**.`,
      fields: [
        guildField(guild),
        {
          label: "Total servers",
          value: String(client.guilds.cache.size),
        },
      ],
    });
  });

  client.on("guildDelete", async (guild) => {
    logger.info({ guildId: guild.id }, "Left guild");
    sendLog({
      level: "warn",
      title: "Removed from a server",
      description: `Removed from **${guild.name}**${guild.available ? "" : " (server unavailable)"}.`,
      fields: [
        guildField(guild),
        {
          label: "Total servers",
          value: String(client.guilds.cache.size),
        },
      ],
    });
  });

  client.on("guildMemberAdd", async (member) => {
    if (member.user.bot) return;
    logger.debug(
      { guildId: member.guild.id, userId: member.id },
      "Member joined",
    );
  });

  client.on("error", (err) => {
    logger.error({ err }, "Discord client error");
    logError("Discord client error", err);
  });

  client.on("warn", (msg) => {
    logger.warn({ warning: msg }, "Discord client warning");
    sendLog({ level: "warn", title: "Discord warning", description: msg });
  });

  client.on("shardDisconnect", (event, shardId) => {
    sendLog({
      level: "error",
      title: "Gateway disconnected",
      description: `Shard ${shardId} closed with code ${event.code}.`,
    });
  });

  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception");
    logError("Uncaught exception", err, {
      Uptime: `${Math.floor((Date.now() - startedAt) / 1000)}s`,
    });
  });

  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Unhandled rejection");
    logError("Unhandled promise rejection", reason);
  });
}
