import { ethers } from "ethers";
import { Keypair } from "@solana/web3.js";
import crypto from "node:crypto";
import { encrypt, decrypt } from "../utils/crypto.js";
import { getChain, getSupportedChainIds } from "../blockchain/chains.js";
import { deriveUtxoWallet } from "../blockchain/utxo.js";
import { tronAddressFromPrivateKey } from "../blockchain/tron.js";
import * as walletRepo from "../database/repositories/wallet.repo.js";
import * as userRepo from "../database/repositories/user.repo.js";
import { logger } from "../utils/logger.js";

function deriveEvmWallet(seed: Buffer): {
  address: string;
  privateKey: string;
} {
  const hdNode = ethers.HDNodeWallet.fromSeed(seed);
  const wallet = hdNode.derivePath("m/44'/60'/0'/0/0");
  return { address: wallet.address, privateKey: wallet.privateKey };
}

function deriveSolanaWallet(seed: Buffer): {
  address: string;
  privateKey: string;
} {
  const keypair = Keypair.fromSeed(seed.subarray(0, 32));
  return {
    address: keypair.publicKey.toBase58(),
    privateKey: Buffer.from(keypair.secretKey).toString("hex"),
  };
}

function deriveTronWallet(seed: Buffer): {
  address: string;
  privateKey: string;
} {
  const hdNode = ethers.HDNodeWallet.fromSeed(seed);
  const wallet = hdNode.derivePath("m/44'/195'/0'/0/0");
  return {
    address: tronAddressFromPrivateKey(wallet.privateKey),
    privateKey: wallet.privateKey,
  };
}

function deriveUtxoWalletFor(
  chainId: string,
  seed: Buffer,
  isTestnet: boolean,
): { address: string; privateKey: string } {
  const chain = getChain(chainId);
  const hdNode = ethers.HDNodeWallet.fromSeed(seed);
  // Bitcoin testnet uses coin type 1; the address format switches to tb1...
  const path = isTestnet
    ? chain.derivationPath.replace(/^m\/84'\/\d+'/, "m/84'/1'")
    : chain.derivationPath;
  const wallet = hdNode.derivePath(path);
  return {
    address: deriveUtxoWallet(chainId, wallet.privateKey, isTestnet),
    privateKey: wallet.privateKey,
  };
}

export async function getOrCreateWallet(
  discordId: string,
  chainId: string,
  isTestnet: boolean,
): Promise<{
  address: string;
  chain: string;
  isNew: boolean;
  newPrivateKey?: string;
}> {
  const user = await userRepo.findOrCreateUser(discordId);
  const existing = await walletRepo.getWallet(user.id, chainId, isTestnet);
  if (existing) {
    return { address: existing.address, chain: chainId, isNew: false };
  }

  const chain = getChain(chainId);
  if (isTestnet && !chain.testnet) {
    throw new Error(
      `${chain.name} is only available on mainnet right now. Switch with /network mainnet.`,
    );
  }

  const seed = crypto
    .createHash("sha512")
    .update(`${user.id}:${chainId}:${isTestnet}`)
    .digest();

  let address: string;
  let privateKey: string;

  if (chain.type === "solana") {
    const result = deriveSolanaWallet(seed);
    address = result.address;
    privateKey = result.privateKey;
  } else if (chain.type === "tron") {
    const result = deriveTronWallet(seed);
    address = result.address;
    privateKey = result.privateKey;
  } else if (chain.type === "utxo") {
    const result = deriveUtxoWalletFor(chainId, seed, isTestnet);
    address = result.address;
    privateKey = result.privateKey;
  } else {
    const result = deriveEvmWallet(seed);
    address = result.address;
    privateKey = result.privateKey;
  }

  const encryptedKey = encrypt(privateKey);
  await walletRepo.createWallet({
    userId: user.id,
    chain: chainId,
    // EVM addresses are case-insensitive; Tron base58 and bech32 addresses are not.
    address,
    encryptedKey,
    isTestnet,
  });

  logger.info({ discordId, chain: chainId, isTestnet }, "Wallet created");
  return { address, chain: chainId, isNew: true, newPrivateKey: privateKey };
}

export async function getAllWallets(discordId: string, isTestnet: boolean) {
  const user = await userRepo.findOrCreateUser(discordId);
  const wallets = await walletRepo.getUserWallets(user.id, isTestnet);

  const existingChains = new Set(
    wallets.map((w: { chain: string }) => w.chain),
  );
  for (const chainId of getSupportedChainIds(isTestnet)) {
    if (!existingChains.has(chainId)) {
      await getOrCreateWallet(discordId, chainId, isTestnet);
    }
  }

  return walletRepo.getUserWallets(user.id, isTestnet);
}

export function getPrivateKey(encryptedKey: string): string {
  return decrypt(encryptedKey);
}

export async function getWalletForChain(
  discordId: string,
  chainId: string,
  isTestnet: boolean,
) {
  const user = await userRepo.getUser(discordId);
  if (!user) return null;
  return walletRepo.getWallet(user.id, chainId, isTestnet);
}
