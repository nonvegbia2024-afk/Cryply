/**
 * Rendering for the help menu: one card plus two dropdowns.
 *
 *   row 1 — categories
 *   row 2 — commands inside the selected category
 *
 * Everything is driven by the live command registry, so a newly registered
 * command shows up in help without touching this file.
 */

import { CHAIN_IDS, getChain } from "../blockchain/chains.js";
import { helpCategoryCard, helpCommandCard } from "./components/cards.js";
import { helpCategoryMenu, helpCommandMenu } from "./components/buttons.js";
import {
  buildHelpCategories,
  commandUsage,
  findCategory,
  type CommandSummary,
  type HelpCategory,
} from "./help-content.js";
import { commands } from "./client.js";
import type { Card } from "./components/ui.js";

export interface HelpView {
  card: Card;
  rows: Array<ReturnType<typeof helpCategoryMenu>>;
  categories: HelpCategory[];
}

function registrySummary(): CommandSummary[] {
  return [...commands.values()].map((command) => ({
    name: command.data.name,
    description:
      (command.data as { description?: string }).description ??
      "No description yet.",
  }));
}

function chainFields(): Array<{ label: string; value: string }> {
  return [
    {
      label: "Supported chains",
      value: CHAIN_IDS.map((chainId) => {
        const chain = getChain(chainId);
        return `${chain.name} (${chain.nativeToken})`;
      }).join("  |  "),
    },
  ];
}

/**
 * Build the help message. Pass a category id to show that page, and a command
 * name to show the detail card for one command.
 */
export function buildHelpView(
  isOwner: boolean,
  categoryId = "overview",
  commandName?: string,
): HelpView {
  const categories = buildHelpCategories(registrySummary(), isOwner);
  const category = findCategory(categories, categoryId);

  if (commandName) {
    const summary =
      (registrySummary().find((c) => c.name === commandName) ??
      categories.flatMap((c) => c.commands).includes(commandName))
        ? { name: commandName, description: "" }
        : undefined;

    if (summary) {
      const card = helpCommandCard({
        name: summary.name,
        description:
          summary.description ||
          "Read the category page for this command's description.",
        usage: commandUsage(summary.name),
      });

      return {
        card,
        categories,
        rows: [
          helpCategoryMenu(categories, category.id),
          helpCommandMenu(category, summary.name),
        ].filter(Boolean) as Array<ReturnType<typeof helpCategoryMenu>>,
      };
    }
  }

  const card = helpCategoryCard({
    category,
    chains: CHAIN_IDS.map((chainId) => {
      const chain = getChain(chainId);
      return { name: chain.name, nativeToken: chain.nativeToken };
    }),
  });

  if (category.id === "overview") {
    card.addFields(...chainFields());
  }

  return {
    card,
    categories,
    rows: [
      helpCategoryMenu(categories, category.id),
      helpCommandMenu(category),
    ].filter(Boolean) as Array<ReturnType<typeof helpCategoryMenu>>,
  };
}

/** Flat text listing used by the prefix help (no dropdowns in plain messages). */
export function buildHelpText(isOwner: boolean): Array<{
  label: string;
  value: string;
}> {
  const categories = buildHelpCategories(registrySummary(), isOwner);
  return categories
    .filter((c) => isOwner || !c.ownerOnly)
    .map((category) => ({
      label: category.label,
      value:
        category.commands.length > 0
          ? category.commands.join(", ")
          : category.summary,
    }));
}
