import { config } from "../config.js";
import { logger } from "./logger.js";

let warned = false;

/** True when the Discord user ID is listed in OWNER_IDS. */
export function isOwner(discordId: string): boolean {
  const owners = config.owners.ids;
  if (owners.length === 0 && !warned) {
    warned = true;
    logger.warn(
      "OWNER_IDS is empty — owner commands (/owner, $ownerhelp) are disabled for everyone",
    );
  }
  return owners.includes(discordId);
}

export function ownerIds(): string[] {
  return [...config.owners.ids];
}

export function ownerDeniedMessage(): string {
  return "This command is reserved for the bot owner.";
}
