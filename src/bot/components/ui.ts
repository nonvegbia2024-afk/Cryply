import {
  ActionRowBuilder,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { BRAND } from "../../utils/constants.js";

/**
 * Cryply UI toolkit — Components V2.
 *
 * Everything the bot renders is built from `Card` containers: an accent color,
 * an optional thumbnail section, text displays, separators and action rows.
 * No embeds, no unicode emoji — artwork and emoji can be layered on later.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export function text(content: string): TextDisplayBuilder {
  return new TextDisplayBuilder().setContent(content);
}

export function divider(large = false): SeparatorBuilder {
  return new SeparatorBuilder()
    .setDivider(true)
    .setSpacing(
      large ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small,
    );
}

export function brandThumbnail(
  url: string = BRAND.icon ?? "",
): ThumbnailBuilder {
  return new ThumbnailBuilder().setURL(url).setDescription(BRAND.name);
}

export function networkLabel(isTestnet: boolean): string {
  return isTestnet ? "Testnet" : "Mainnet";
}

/** ASCII progress meter, e.g. `[######----] 6/10 claimed`. */
export function progressBar(
  current: number,
  total: number,
  length = 10,
): string {
  const safeTotal = Math.max(1, total);
  const filled = Math.max(
    0,
    Math.min(length, Math.round((current / safeTotal) * length)),
  );
  return `[${"#".repeat(filled)}${"-".repeat(length - filled)}] ${current}/${total}`;
}

/** Truncate a value so a card never blows past Discord's component limits. */
export function clamp(value: string, max = 1000): string {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

export interface CardField {
  label: string;
  value: string;
}

type CardFieldInput =
  | CardField
  | { name: string; value: string; inline?: boolean };

interface CardAuthor {
  name: string;
  iconURL?: string;
}

/**
 * Fluent Components V2 card builder.
 *
 * Layout:
 *
 *   -# EYEBROW
 *   ## Title
 *   Description / body copy
 *   ---
 *   **Label:** value
 *   ---
 *   -# footer | timestamp
 *   [ action rows ]
 */
export class Card {
  private accent?: number;
  private eyebrow?: string;
  private titleText?: string;
  private bodyText?: string;
  private fields: CardField[] = [];
  private footerText?: string;
  private showTimestamp = false;
  private thumbnailUrl?: string | null;
  private rows: ActionRowBuilder<MessageActionRowComponentBuilder>[] = [];
  private extraBlocks: string[] = [];

  setColor(color: number): this {
    this.accent = color;
    return this;
  }

  /** Alias for setColor — containers call it an accent color. */
  setAccentColor(color: number): this {
    return this.setColor(color);
  }

  setAuthor(author: CardAuthor | string): this {
    this.eyebrow = typeof author === "string" ? author : author.name;
    return this;
  }

  /** Small label rendered above the title, e.g. `Cryply | Tip`. */
  setEyebrow(eyebrow: string): this {
    this.eyebrow = eyebrow;
    return this;
  }

  setTitle(title: string): this {
    this.titleText = title;
    return this;
  }

  setDescription(description: string): this {
    this.bodyText = description;
    return this;
  }

  /** Append a raw markdown block (headings, code, quotes, ...). */
  addText(content: string): this {
    this.extraBlocks.push(content);
    return this;
  }

  addFields(...fields: Array<CardFieldInput | CardFieldInput[]>): this {
    for (const field of fields.flat()) {
      const label = "label" in field ? field.label : field.name;
      this.fields.push({ label, value: field.value });
    }
    return this;
  }

  setFooter(footer: string | { text: string }): this {
    this.footerText = typeof footer === "string" ? footer : footer.text;
    return this;
  }

  setTimestamp(show = true): this {
    this.showTimestamp = show;
    return this;
  }

  setThumbnail(url: string | null | undefined): this {
    this.thumbnailUrl = url;
    return this;
  }

  addActionRow(row: ActionRowBuilder<MessageActionRowComponentBuilder>): this {
    this.rows.push(row);
    return this;
  }

  addActionRows(
    ...rows: ActionRowBuilder<MessageActionRowComponentBuilder>[]
  ): this {
    this.rows.push(...rows);
    return this;
  }

  private renderField(field: CardField): string {
    const label = `**${field.label}**`;
    const value = clamp(field.value, 1000);
    if (value.includes("\n") || value.length > 48) {
      return `${label}\n${value}`;
    }
    return `${label}: ${value}`;
  }

  build(): ContainerBuilder {
    const container = new ContainerBuilder();
    if (this.accent !== undefined) container.setAccentColor(this.accent);

    const header: string[] = [];
    if (this.eyebrow) header.push(`-# ${this.eyebrow.toUpperCase()}`);
    if (this.titleText) header.push(`## ${this.titleText}`);

    const headerText = header.join("\n");

    if (headerText || this.bodyText) {
      const thumbnail =
        this.thumbnailUrl === undefined ? BRAND.icon : this.thumbnailUrl;

      if (thumbnail) {
        const section = new SectionBuilder();
        if (headerText) section.addTextDisplayComponents(text(headerText));
        if (this.bodyText)
          section.addTextDisplayComponents(text(this.bodyText));
        section.setThumbnailAccessory(brandThumbnail(thumbnail));
        container.addSectionComponents(section);
      } else {
        if (headerText) container.addTextDisplayComponents(text(headerText));
        if (this.bodyText)
          container.addTextDisplayComponents(text(this.bodyText));
      }
    }

    for (const block of this.extraBlocks) {
      container.addSeparatorComponents(divider());
      container.addTextDisplayComponents(text(block));
    }

    if (this.fields.length > 0) {
      container.addSeparatorComponents(divider());
      container.addTextDisplayComponents(
        text(this.fields.map((field) => this.renderField(field)).join("\n")),
      );
    }

    if (this.footerText || this.showTimestamp) {
      const parts: string[] = [];
      if (this.footerText) parts.push(this.footerText);
      if (this.showTimestamp)
        parts.push(`<t:${Math.floor(Date.now() / 1000)}:R>`);
      container.addSeparatorComponents(divider());
      container.addTextDisplayComponents(text(`-# ${parts.join(" | ")}`));
    }

    for (const row of this.rows) {
      container.addActionRowComponents(row);
    }

    // A container must never be empty — fall back to a zero-width text display.
    if (container.components.length === 0) {
      container.addTextDisplayComponents(text("\u200b"));
    }

    return container;
  }
}

// ---------------------------------------------------------------------------
// Payload helpers
// ---------------------------------------------------------------------------

export type V2Item =
  | Card
  | ContainerBuilder
  | ActionRowBuilder<MessageActionRowComponentBuilder>;

function toContainers(items: V2Item[]): ContainerBuilder[] {
  const containers: ContainerBuilder[] = [];

  for (const item of items) {
    if (item instanceof ActionRowBuilder) {
      const target = containers.at(-1);
      if (target) {
        target.addActionRowComponents(item);
      } else {
        containers.push(new ContainerBuilder().addActionRowComponents(item));
      }
    } else if (item instanceof Card) {
      containers.push(item.build());
    } else {
      containers.push(item);
    }
  }

  return containers;
}

/**
 * Components V2 payload for replies, channel sends and DMs.
 *
 * @example
 * await interaction.reply(v2Ephemeral(errorCard("Something broke")));
 */
export function v2(...items: V2Item[]): {
  components: ContainerBuilder[];
  flags: MessageFlags.IsComponentsV2;
} {
  return {
    components: toContainers(items),
    flags: MessageFlags.IsComponentsV2,
  };
}

/** Components V2 payload that is only visible to the invoking user. */
export function v2Ephemeral(...items: V2Item[]): {
  components: ContainerBuilder[];
  flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;
} {
  const flags = (MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral) as
    | MessageFlags.IsComponentsV2
    | MessageFlags.Ephemeral;
  return {
    components: toContainers(items),
    flags,
  };
}

/**
 * Components V2 payload for editing a deferred reply / existing message.
 *
 * The flag can only ever be set, never removed, so it is always included and
 * the ephemeral bit is left alone (Discord keeps the original visibility).
 */
export function v2Edit(...items: V2Item[]): {
  content: null;
  components: ContainerBuilder[];
  flags: MessageFlags.IsComponentsV2;
} {
  return {
    // An edit that turns a message into Components V2 has to clear the old
    // content (e.g. the "thinking..." placeholder left by deferReply).
    content: null,
    components: toContainers(items),
    flags: MessageFlags.IsComponentsV2,
  };
}
