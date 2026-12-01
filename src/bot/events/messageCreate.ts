import { type Client, type Message, ChannelType } from "discord.js";
import { PREFIX } from "../../utils/constants.js";
import { logger } from "../../utils/logger.js";
import { handlePrefixCommand } from "../prefix/index.js";
import { errorCard } from "../components/cards.js";
import { v2 } from "../components/ui.js";

const SUPPORTED_CHANNEL_TYPES = new Set([
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread,
  ChannelType.AnnouncementThread,
  ChannelType.GuildForum,
  ChannelType.DM,
]);

export function registerMessageHandler(client: Client): void {
  client.on("messageCreate", async (message: Message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    // Only handle in supported channel types (guild channels, threads, forums, DMs)
    if (
      message.channel.type !== undefined &&
      !SUPPORTED_CHANNEL_TYPES.has(message.channel.type)
    ) {
      return;
    }

    // Rate limiting is handled inside handlePrefixCommand
    try {
      await handlePrefixCommand(message);
    } catch (err) {
      logger.error({ err, user: message.author.id }, "Prefix command failed");
      await message
        .reply(v2(errorCard("Something went wrong. Please try again later.")))
        .catch(() => {});
    }
  });
}
