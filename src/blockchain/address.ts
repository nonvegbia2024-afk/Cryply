import { PublicKey } from "@solana/web3.js";
import { ethers } from "ethers";
import { getChain } from "./chains.js";
import { isValidUtxoAddress } from "./utxo.js";
import { isValidTronAddress } from "./tron.js";

/** True when `address` is a syntactically valid address for the chain. */
export function isValidAddress(chainId: string, address: string): boolean {
  const chain = getChain(chainId);
  switch (chain.type) {
    case "evm":
      return ethers.isAddress(address);
    case "solana":
      try {
        return new PublicKey(address).toBase58() === address;
      } catch {
        return false;
      }
    case "utxo":
      // Syntax check only: both mainnet and testnet address formats are valid.
      return (
        isValidUtxoAddress(chainId, address, false) ||
        isValidUtxoAddress(chainId, address, true)
      );
    case "tron":
      return isValidTronAddress(address);
    default:
      return false;
  }
}

export function addressValidationError(chainId: string): string {
  const chain = getChain(chainId);
  switch (chain.type) {
    case "evm":
      return "That does not look like a valid EVM address (0x...).";
    case "solana":
      return "That does not look like a valid Solana address.";
    case "utxo":
      return `That does not look like a valid ${chain.name} address.`;
    case "tron":
      return "That does not look like a valid Tron address (T...).";
    default:
      return "That address is not valid for this chain.";
  }
}

/**
 * Token contract addresses are compared as exact strings in the database. EVM
 * and Solana contracts are case-insensitive, Tron base58 addresses are not.
 */
export function normalizeTokenAddress(
  chainId: string,
  address: string,
): string {
  return getChain(chainId).type === "tron" ? address : address.toLowerCase();
}
