import { Keypair, PublicKey } from "@solana/web3.js";
import { prisma } from "./client.js";
import { decrypt } from "../utils/crypto.js";
import { logger } from "../utils/logger.js";

function isValidSolanaAddress(address: string): boolean {
  try {
    return new PublicKey(address).toBase58() === address;
  } catch {
    return false;
  }
}

/**
 * Older builds lowercased every wallet address before storing it. That is
 * correct for EVM but destroys Solana base58 addresses. The key itself is still
 * valid, so the public key can be re-derived and the row repaired in place.
 */
async function repairSolanaAddresses(): Promise<number> {
  const wallets = await prisma.wallet.findMany({ where: { chain: "solana" } });
  let repaired = 0;

  for (const wallet of wallets) {
    if (isValidSolanaAddress(wallet.address)) continue;
    try {
      const secretKey = Buffer.from(decrypt(wallet.encryptedKey), "hex");
      const keypair = Keypair.fromSecretKey(secretKey);
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { address: keypair.publicKey.toBase58() },
      });
      repaired++;
    } catch (err) {
      logger.error(
        { err, walletId: wallet.id },
        "Could not repair Solana wallet address",
      );
    }
  }

  return repaired;
}

/**
 * Token contract addresses are compared as exact strings. Older rows stored EVM
 * checksummed casing while deposits stored lowercase, so balances could vanish.
 * Lowercase every non-Tron token key once.
 */
async function normalizeTokenKeys(): Promise<number> {
  return prisma.$executeRawUnsafe(
    `UPDATE "Transaction" SET token = lower(token) WHERE chain <> 'tron' AND token <> 'native' AND token <> lower(token)`,
  );
}

export async function repairLegacyData(): Promise<void> {
  try {
    const solanaRepaired = await repairSolanaAddresses();
    if (solanaRepaired > 0) {
      logger.warn(
        { wallets: solanaRepaired },
        "Repaired Solana wallet addresses that had been lowercased by an older build",
      );
    }
  } catch (err) {
    logger.error({ err }, "Solana wallet repair failed");
  }

  try {
    const tokenRows = await normalizeTokenKeys();
    if (tokenRows > 0) {
      logger.warn(
        { rows: tokenRows },
        "Normalised legacy token contract casing",
      );
    }
  } catch (err) {
    logger.error({ err }, "Token key normalisation failed");
  }
}
