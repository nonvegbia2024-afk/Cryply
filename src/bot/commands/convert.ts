import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { convertAmount } from "../../core/convert.service.js";
import { convertCard, errorCard } from "../components/cards.js";
import { v2Edit } from "../components/ui.js";
import type { BotCommand } from "../client.js";

const data = new SlashCommandBuilder()
  .setName("convert")
  .setDescription("Convert between coins or to USD")
  .addNumberOption((opt) =>
    opt
      .setName("amount")
      .setDescription("How much to convert")
      .setRequired(true)
      .setMinValue(0),
  )
  .addStringOption((opt) =>
    opt
      .setName("from")
      .setDescription("Source symbol, e.g. BTC, ETH, SOL, USDT, USD")
      .setRequired(true),
  )
  .addStringOption((opt) =>
    opt
      .setName("to")
      .setDescription("Target symbol, e.g. USD, ETH, TRX")
      .setRequired(true),
  );

async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const amount = interaction.options.getNumber("amount", true);
  const from = interaction.options.getString("from", true);
  const to = interaction.options.getString("to", true);

  const result = await convertAmount(amount, from, to);
  if (!result.ok) {
    await interaction.editReply(
      v2Edit(errorCard(result.error ?? "Conversion failed.")),
    );
    return;
  }

  await interaction.editReply(
    v2Edit(
      convertCard({
        amount: result.amount,
        from: result.from,
        to: result.to,
        result: result.result!,
        rate: result.rate!,
      }),
    ),
  );
}

export default { data, execute } satisfies BotCommand;
