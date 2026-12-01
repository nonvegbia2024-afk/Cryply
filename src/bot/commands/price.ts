import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { getPrice } from "../../core/price.service.js";
import { priceCard, errorCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("price")
  .setDescription("Check current token price")
  .addStringOption((opt) =>
    opt
      .setName("token")
      .setDescription("Token symbol (e.g. BTC, ETH, SOL, USDT)")
      .setRequired(true),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const symbol = interaction.options.getString("token", true).toUpperCase();
  const info = await getPrice(symbol);

  if (!info) {
    await interaction.editReply(
      v2Edit(errorCard(`Price data not available for ${symbol}.`)),
    );
    return;
  }

  await interaction.editReply(
    v2Edit(
      priceCard({
        symbol,
        price: info.price,
        change24h: info.change24h,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
