import type { Client, GuildMember } from "discord.js";
import { helpCard } from "../components/cards.js";
import { v2 } from "../components/ui.js";
import { BRAND, PREFIX } from "../../utils/constants.js";
import { getChain, getSupportedChainIds } from "../../blockchain/chains.js";
import { logger } from "../../utils/logger.js";

export function registerGuildMemberEvents(client: Client): void {
  client.on("guildMemberAdd", async (member: GuildMember) => {
    logger.debug(
      { guild: member.guild.id, user: member.id },
      "New member joined",
    );

    try {
      const card = helpCard({
        chains: getSupportedChainIds(false).map((chainId) => {
          const chain = getChain(chainId);
          return { name: chain.name, nativeToken: chain.nativeToken };
        }),
        prefix: PREFIX,
      })
        .setTitle(`Welcome to ${BRAND.name}`)
        .setDescription(
          `**${member.guild.name}** uses **${BRAND.name}** for instant crypto tipping across 10 blockchains (Bitcoin, Litecoin, Ethereum, Solana, Tron and more).\n\n` +
            "Fund a wallet with `/wallet deposit`, then tip anyone with `/tip`.",
        );

      await member.send(v2(card));
    } catch {
      // DMs disabled
    }
  });
}
