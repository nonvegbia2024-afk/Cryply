import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { getPrices } from "../../core/price.service.js";
import { errorCard, pricesCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const DEFAULT_SYMBOLS = ["BTC", "ETH", "SOL", "LTC", "TRX", "POL"];

const data = new SlashCommandBuilder()
  .setName("prices")
  .setDescription("Market overview for the major coins")
  .addStringOption((opt) =>
    opt
      .setName("tokens")
      .setDescription(
        "Space separated symbols (default: BTC ETH SOL LTC TRX POL)",
      )
      .setMaxLength(120),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const input = interaction.options.getString("tokens");
  const symbols = input
    ? input
        .split(/[\s,]+/)
        .map((symbol) => symbol.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 10)
    : DEFAULT_SYMBOLS;

  const prices = await getPrices(symbols);
  if (prices.size === 0) {
    await interaction.editReply(
      v2Edit(
        errorCard("Price data is unavailable right now. Try again shortly."),
      ),
    );
    return;
  }

  const rows = symbols
    .filter((symbol) => prices.has(symbol))
    .map((symbol) => {
      const info = prices.get(symbol)!;
      const price =
        info.price >= 1
          ? `$${info.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
          : `$${info.price.toLocaleString("en-US", { maximumFractionDigits: 8 })}`;
      const sign = info.change24h >= 0 ? "+" : "";
      return {
        symbol,
        price,
        change: `${sign}${info.change24h.toFixed(2)}%`,
      };
    });

  await interaction.editReply(v2Edit(pricesCard({ rows })));
}

export default { data, execute } satisfies BotCommand;
