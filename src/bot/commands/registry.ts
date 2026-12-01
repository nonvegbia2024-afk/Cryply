import type { BotCommand } from "../client.js";

/**
 * Single source of truth for slash commands. Both the runtime dispatcher
 * (`startBot`) and `deploy-commands` read this list, so a command can never be
 * loaded but undeployed again.
 */
export const COMMAND_IMPORTS: Array<() => Promise<{ default: BotCommand }>> = [
  () => import("./wallet.js"),
  () => import("./tip.js"),
  () => import("./rain.js"),
  () => import("./airdrop.js"),
  () => import("./balance.js"),
  () => import("./history.js"),
  () => import("./leaderboard.js"),
  () => import("./price.js"),
  () => import("./prices.js"),
  () => import("./convert.js"),
  () => import("./gas.js"),
  () => import("./stats.js"),
  () => import("./invite.js"),
  () => import("./deposit.js"),
  () => import("./withdraw.js"),
  () => import("./network.js"),
  () => import("./help.js"),
  () => import("./owner.js"),
];

export async function loadCommands(): Promise<BotCommand[]> {
  const modules = await Promise.all(COMMAND_IMPORTS.map((load) => load()));
  return modules.map((mod) => mod.default);
}
