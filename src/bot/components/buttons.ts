import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import type { HelpCategory } from "../help-content.js";
import { getChain, getSupportedChainIds } from "../../blockchain/chains.js";

/**
 * Button rows for Components V2 containers.
 * Labels only for now — icon emoji can be layered on later.
 */

export function airdropClaimButton(
  airdropId: string,
): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`airdrop_claim:${airdropId}`)
      .setLabel("Claim airdrop")
      .setStyle(ButtonStyle.Success),
  );
}

export function confirmCancelButtons(
  actionId: string,
): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`confirm:${actionId}`)
      .setLabel("Confirm")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`cancel:${actionId}`)
      .setLabel("Cancel")
      .setStyle(ButtonStyle.Danger),
  );
}

export function paginationButtons(
  prefix: string,
  currentPage: number,
  totalPages: number,
): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${prefix}:prev:${currentPage}`)
      .setLabel("Prev")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage <= 1),
    new ButtonBuilder()
      .setCustomId(`${prefix}:page`)
      .setLabel(`${currentPage} / ${totalPages}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`${prefix}:next:${currentPage}`)
      .setLabel("Next")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage >= totalPages),
  );
}

export function tipActionRow(): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("cryply:balance")
      .setLabel("Balance")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("cryply:leaderboard")
      .setLabel("Leaderboard")
      .setStyle(ButtonStyle.Secondary),
  );
}

export function depositActionRow(): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("cryply:balance")
      .setLabel("Check balance")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("cryply:wallet")
      .setLabel("All wallets")
      .setStyle(ButtonStyle.Secondary),
  );
}

export function withdrawActionRow(): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("cryply:balance")
      .setLabel("Check balance")
      .setStyle(ButtonStyle.Secondary),
  );
}

export function cryplyMenuRow1(): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("cryply:balance")
      .setLabel("Balance")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("cryply:deposit")
      .setLabel("Deposit")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("cryply:withdraw_info")
      .setLabel("Withdraw")
      .setStyle(ButtonStyle.Primary),
  );
}

export function cryplyMenuRow2(): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("cryply:tip_info")
      .setLabel("Tip")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("cryply:leaderboard")
      .setLabel("Leaderboard")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("cryply:prices")
      .setLabel("Prices")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("cryply:help")
      .setLabel("Help")
      .setStyle(ButtonStyle.Secondary),
  );
}

/** Category picker for the help menu. */
export function helpCategoryMenu(
  categories: HelpCategory[],
  selected: string,
): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("help:category")
      .setPlaceholder("Browse a category")
      .addOptions(
        categories.slice(0, 25).map((category) => ({
          label: category.label,
          description: category.summary,
          value: category.id,
          default: category.id === selected,
        })),
      ),
  );
}

/** Command picker for the currently selected help category. */
export function helpCommandMenu(
  category: HelpCategory,
  selected?: string,
): ActionRowBuilder<MessageActionRowComponentBuilder> | null {
  if (category.commands.length === 0) return null;

  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new StringSelectMenuBuilder()
      // The category travels in the customId so the handler never has to
      // inspect the existing message components.
      .setCustomId(`help:command:${category.id}`)
      .setPlaceholder(`Commands in ${category.label}`)
      .addOptions(
        category.commands.slice(0, 25).map((name) => ({
          label: name,
          value: name,
          default: name === selected,
        })),
      ),
  );
}

/** Chain picker for /deposit. */
export function depositChainMenu(
  isTestnet: boolean,
  selected?: string,
): ActionRowBuilder<MessageActionRowComponentBuilder> {
  return new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("deposit:chain")
      .setPlaceholder("Pick a chain")
      .addOptions(
        getSupportedChainIds(isTestnet).map((chainId) => {
          const chain = getChain(chainId);
          return {
            label: chain.name,
            description: `${chain.nativeToken} | ${chain.type.toUpperCase()}`,
            value: chainId,
            default: chainId === selected,
          };
        }),
      ),
  );
}
