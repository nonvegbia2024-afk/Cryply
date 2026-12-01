import {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  type ChatInputCommandInteraction,
} from "discord.js";
// Re-export client reference so services can send DMs
export let activeClient: Client | null = null;
import { config } from "../config.js";
import { logger } from "../utils/logger.js";
import { registerEvents } from "./events/ready.js";
import { registerInteractionHandler } from "./events/interactionCreate.js";
import { registerMessageHandler } from "./events/messageCreate.js";
import { registerGuildMemberEvents } from "./events/guildMemberAdd.js";
import { loadCommands } from "./commands/registry.js";
import { initLogChannel } from "../utils/log-channel.js";

export interface BotCommand {
  data: { name: string; description?: string; toJSON: () => unknown };
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
  autocomplete?: (
    interaction: import("discord.js").AutocompleteInteraction,
  ) => Promise<void>;
}

export const commands = new Collection<string, BotCommand>();

export function createClient(): Client {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel, Partials.Message],
  });

  registerEvents(client);
  registerInteractionHandler(client);
  registerMessageHandler(client);
  registerGuildMemberEvents(client);

  return client;
}

export async function startBot(): Promise<Client> {
  const client = createClient();

  const commandModules = await loadCommands();

  for (const cmd of commandModules) {
    commands.set(cmd.data.name, cmd);
  }

  await client.login(config.discord.token);
  activeClient = client;
  initLogChannel(client, config.logs.channelId || null);
  logger.info(`Bot logged in with ${commands.size} commands`);
  return client;
}
