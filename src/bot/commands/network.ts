import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import * as userRepo from "../../database/repositories/user.repo.js";
import { successCard, networkCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("network")
  .setDescription("Switch between mainnet and testnet")
  .addStringOption((opt) =>
    opt
      .setName("mode")
      .setDescription("Network to switch to")
      .addChoices(
        { name: "Mainnet", value: "mainnet" },
        { name: "Testnet", value: "testnet" },
      ),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const mode = interaction.options.getString("mode") as
    | "mainnet"
    | "testnet"
    | null;

  if (!mode) {
    const current = await userRepo.getUserNetwork(interaction.user.id);
    await interaction.editReply(
      v2Edit(
        networkCard({ mode: current === "testnet" ? "testnet" : "mainnet" }),
      ),
    );
    return;
  }

  await userRepo.findOrCreateUser(interaction.user.id);
  await userRepo.setUserNetwork(interaction.user.id, mode);

  await interaction.editReply(
    v2Edit(
      successCard(
        "Network switched",
        `You are now using **${mode}**. All commands will use ${mode} endpoints.`,
      ),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
