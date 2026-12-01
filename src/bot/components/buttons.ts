import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type MessageActionRowComponentBuilder,
} from "discord.js";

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
