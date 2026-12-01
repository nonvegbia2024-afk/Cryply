import { ethers } from "ethers";
import { Keypair } from "@solana/web3.js";
import * as userRepo from "../database/repositories/user.repo.js";
import * as walletRepo from "../database/repositories/wallet.repo.js";
import * as txRepo from "../database/repositories/transaction.repo.js";
import { getChain, getExplorerTxUrl } from "../blockchain/chains.js";
import { getEvmProvider, waitForTransaction } from "../blockchain/provider.js";
import { transferSol, transferSplToken } from "../blockchain/solana.js";
import { sendUtxo } from "../blockchain/utxo.js";
import {
  sendTrc20,
  sendTron,
  waitForTronTransaction,
} from "../blockchain/tron.js";
import {
  addressValidationError,
  isValidAddress,
} from "../blockchain/address.js";
import { getPrivateKey } from "./wallet.service.js";
import { TXN_TYPES, SECURITY_LIMITS } from "../utils/constants.js";
import { formatTokenAmount } from "../utils/format.js";
import { logger } from "../utils/logger.js";
import { logSecurityEvent } from "../utils/security.js";
import { dmUser, logToAllChannels } from "../bot/notifications.js";
import { withdrawNoticeCard } from "../bot/components/cards.js";

export interface WithdrawResult {
  success: boolean;
  error?: string;
  txHash?: string;
  chain: string;
  amount: string;
  tokenSymbol: string;
}

const ERC20_ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
];

export async function withdraw(
  discordId: string,
  toAddress: string,
  amount: string,
  tokenSymbol: string,
  chainId: string,
  token: string,
  decimals: number,
  isTestnet: boolean,
): Promise<WithdrawResult> {
  const chain = getChain(chainId);
  const user = await userRepo.findOrCreateUser(discordId);

  if (isTestnet && !chain.testnet) {
    return {
      success: false,
      error: `${chain.name} is only available on mainnet right now. Switch with /network mainnet.`,
      chain: chainId,
      amount,
      tokenSymbol,
    };
  }

  if (!isValidAddress(chainId, toAddress)) {
    return {
      success: false,
      error: addressValidationError(chainId),
      chain: chainId,
      amount,
      tokenSymbol,
    };
  }

  const balance = await txRepo.getUserBalance(
    user.id,
    chainId,
    token,
    isTestnet,
  );
  const amountBigInt = BigInt(amount);

  if (balance < amountBigInt) {
    return {
      success: false,
      error: "Insufficient balance",
      chain: chainId,
      amount,
      tokenSymbol,
    };
  }

  const wallet = await walletRepo.getWallet(user.id, chainId, isTestnet);
  if (!wallet) {
    return {
      success: false,
      error: "No wallet found for this chain",
      chain: chainId,
      amount,
      tokenSymbol,
    };
  }

  const pk = getPrivateKey(wallet.encryptedKey);
  let txHash: string;

  try {
    if (chain.type === "utxo") {
      txHash = await sendUtxo({
        chainId,
        isTestnet,
        privateKeyHex: pk,
        fromAddress: wallet.address,
        toAddress,
        amount: amountBigInt,
      });
    } else if (chain.type === "tron") {
      if (token === "native") {
        txHash = await sendTron({
          chainId,
          isTestnet,
          privateKeyHex: pk,
          fromAddress: wallet.address,
          toAddress,
          amount: amountBigInt,
        });
      } else {
        txHash = await sendTrc20({
          chainId,
          isTestnet,
          privateKeyHex: pk,
          fromAddress: wallet.address,
          toAddress,
          contract: token,
          amount: amountBigInt,
        });
      }
      await waitForTronTransaction(chainId, isTestnet, txHash);
    } else if (chain.type === "solana") {
      const keypair = Keypair.fromSecretKey(Buffer.from(pk, "hex"));
      if (token === "native") {
        txHash = await transferSol(keypair, toAddress, amountBigInt, isTestnet);
      } else {
        txHash = await transferSplToken(
          keypair,
          toAddress,
          token,
          amountBigInt,
          isTestnet,
        );
      }
    } else {
      const provider = getEvmProvider(chainId, isTestnet);
      const signer = new ethers.Wallet(pk, provider);

      if (token === "native") {
        const tx = await signer.sendTransaction({
          to: toAddress,
          value: amountBigInt,
        });
        txHash = tx.hash;
      } else {
        const contract = new ethers.Contract(token, ERC20_ABI, signer);
        const tx = await contract.transfer(toAddress, amountBigInt);
        txHash = tx.hash;
      }

      const receipt = await waitForTransaction(chainId, isTestnet, txHash, 1);
      if (!receipt || receipt.status !== 1) {
        return {
          success: false,
          error: "Transaction reverted",
          chain: chainId,
          amount,
          tokenSymbol,
        };
      }
    }
  } catch (err) {
    logger.error(
      { err, discordId, chain: chainId, amount, tokenSymbol },
      "Withdraw failed",
    );
    logSecurityEvent({
      type: "WITHDRAWAL_FAILED",
      discordId,
      chainId,
      amount,
      decimals,
      tokenSymbol,
      isTestnet,
      extra: { error: (err as Error).message, to: toAddress },
    });
    return {
      success: false,
      error: `Transaction failed: ${(err as Error).message}`,
      chain: chainId,
      amount,
      tokenSymbol,
    };
  }

  await txRepo.createTransaction({
    type: TXN_TYPES.WITHDRAW,
    senderId: user.id,
    chain: chainId,
    token,
    tokenSymbol,
    amount,
    txHash,
    isTestnet,
    status: "completed",
  });

  logger.info(
    { discordId, chain: chainId, amount, txHash, tokenSymbol },
    "Withdrawal completed",
  );

  // Security event — always log withdrawals, alert if large
  const largeRaw = SECURITY_LIMITS.largeWithdrawRaw[chainId];
  const isLarge = largeRaw && BigInt(amount) >= BigInt(largeRaw);
  logSecurityEvent({
    type: isLarge ? "LARGE_WITHDRAWAL" : "WITHDRAWAL_COMPLETED",
    discordId,
    chainId,
    amount,
    decimals,
    tokenSymbol,
    txHash,
    isTestnet,
    extra: { to: toAddress },
  });

  const formatted = formatTokenAmount(amount, decimals);
  const txUrl = getExplorerTxUrl(chainId, txHash, isTestnet);

  // DM the user to confirm
  dmUser(discordId, [
    withdrawNoticeCard({
      formatted,
      tokenSymbol,
      chainId,
      toAddress,
      txUrl,
      isTestnet,
      forUser: true,
    }),
  ]).catch(() => {});

  // Log to all configured guild log channels
  logToAllChannels([
    withdrawNoticeCard({
      formatted,
      tokenSymbol,
      chainId,
      toAddress,
      txUrl,
      isTestnet,
      forUser: false,
    }),
  ]).catch(() => {});

  return { success: true, txHash, chain: chainId, amount, tokenSymbol };
}
