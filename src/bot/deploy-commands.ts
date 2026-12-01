import { REST, Routes } from "discord.js";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";
import { loadCommands } from "./commands/registry.js";

export async function deployCommands(): Promise<void> {
  const commandModules = await loadCommands();

  const commands = commandModules.map((cmd) => cmd.data.toJSON());

  const rest = new REST({ version: "10" }).setToken(config.discord.token);

  if (config.discord.guildId) {
    await rest.put(
      Routes.applicationGuildCommands(
        config.discord.clientId,
        config.discord.guildId,
      ),
      { body: commands },
    );
    logger.info(
      `Deployed ${commands.length} commands to guild ${config.discord.guildId}`,
    );
  } else {
    await rest.put(Routes.applicationCommands(config.discord.clientId), {
      body: commands,
    });
    logger.info(`Deployed ${commands.length} commands globally`);
  }
}
