import * as bitcoin from "bitcoinjs-lib";
import { ECPairFactory } from "ecpair";
import * as ecc from "tiny-secp256k1";
import { getChain, requireNetwork } from "./chains.js";
import { logger } from "../utils/logger.js";

bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);

const LITECOIN: bitcoin.networks.Network = {
  messagePrefix: "\x19Litecoin Signed Message:\n",
  bech32: "ltc",
  bip32: { public: 0x0488b21e, private: 0x0488ade4 },
  pubKeyHash: 0x30,
  scriptHash: 0x32,
  wif: 0xb0,
};

const LITECOIN_TESTNET: bitcoin.networks.Network = {
  messagePrefix: "\x19Litecoin Signed Message:\n",
  bech32: "tltc",
  bip32: { public: 0x043587cf, private: 0x04358394 },
  pubKeyHash: 0x6f,
  scriptHash: 0x3a,
  wif: 0xef,
};

export function utxoNetwork(
  chainId: string,
  isTestnet: boolean,
): bitcoin.networks.Network {
  switch (chainId) {
    case "bitcoin":
      return isTestnet ? bitcoin.networks.testnet : bitcoin.networks.bitcoin;
    case "litecoin":
      return isTestnet ? LITECOIN_TESTNET : LITECOIN;
    default:
      throw new Error(`Not a UTXO chain: ${chainId}`);
  }
}

/**
 * ethers returns private keys as `0x…`; `Buffer.from(hex, "hex")` stops at the
 * `x` and yields an empty buffer, so normalise before handing keys to bitcoinjs.
 */
function keyBytes(privateKeyHex: string): Buffer {
  const clean = privateKeyHex.trim().replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error("Invalid private key: expected 32 bytes of hex");
  }
  return Buffer.from(clean, "hex");
}

/** Native segwit (bech32) address for a secp256k1 private key. */
export function deriveUtxoWallet(
  chainId: string,
  privateKeyHex: string,
  isTestnet: boolean,
): string {
  const signer = ECPair.fromPrivateKey(keyBytes(privateKeyHex), {
    network: utxoNetwork(chainId, isTestnet),
  });
  const payment = bitcoin.payments.p2wpkh({
    pubkey: Buffer.from(signer.publicKey),
    network: utxoNetwork(chainId, isTestnet),
  });
  if (!payment.address) throw new Error("Failed to derive UTXO address");
  return payment.address;
}

export function isValidUtxoAddress(
  chainId: string,
  address: string,
  isTestnet: boolean,
): boolean {
  try {
    bitcoin.address.toOutputScript(address, utxoNetwork(chainId, isTestnet));
    return true;
  } catch {
    return false;
  }
}

interface EsploraUtxo {
  txid: string;
  vout: number;
  value: number;
  status: { confirmed: boolean };
}

interface EsploraVout {
  scriptpubkey_address?: string;
  value: number;
}

export interface EsploraTx {
  txid: string;
  vin: { txid: string; vout: number; prevout: EsploraVout | null }[];
  vout: EsploraVout[];
  status: { confirmed: boolean; block_height?: number; block_time?: number };
}

async function esploraGet<T>(
  chainId: string,
  isTestnet: boolean,
  path: string,
): Promise<T> {
  const net = requireNetwork(chainId, isTestnet);
  if (!net.apiUrl)
    throw new Error(`${chainId} has no Esplora endpoint configured`);
  const res = await fetch(`${net.apiUrl}${path}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Esplora ${path} failed: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

/** Confirmed + mempool balance in base units (satoshi / litoshi). */
export async function getUtxoBalance(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<string> {
  const stats = await esploraGet<{
    chain_stats: { funded_txo_sum: number; spent_txo_sum: number };
    mempool_stats: { funded_txo_sum: number; spent_txo_sum: number };
  }>(chainId, isTestnet, `/address/${address}`);
  const confirmed =
    stats.chain_stats.funded_txo_sum - stats.chain_stats.spent_txo_sum;
  const pending =
    stats.mempool_stats.funded_txo_sum - stats.mempool_stats.spent_txo_sum;
  return BigInt(confirmed + pending).toString();
}

export async function listUtxos(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<EsploraUtxo[]> {
  const utxos = await esploraGet<EsploraUtxo[]>(
    chainId,
    isTestnet,
    `/address/${address}/utxo`,
  );
  return utxos.filter((u) => u.status.confirmed);
}

export async function getAddressTransactions(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<EsploraTx[]> {
  return esploraGet<EsploraTx[]>(chainId, isTestnet, `/address/${address}/txs`);
}

export async function getTransaction(
  chainId: string,
  txid: string,
  isTestnet: boolean,
): Promise<EsploraTx> {
  return esploraGet<EsploraTx>(chainId, isTestnet, `/tx/${txid}`);
}

/** Fee rate in sat/vB from the mempool depth chart, defaulting to 10. */
export async function getFeeRate(
  chainId: string,
  isTestnet: boolean,
): Promise<number> {
  try {
    const estimates = await esploraGet<Record<string, number>>(
      chainId,
      isTestnet,
      `/fee-estimates`,
    );
    const target =
      estimates["2"] ?? estimates["1"] ?? Object.values(estimates)[0];
    if (!target || !Number.isFinite(target)) return 10;
    return Math.max(1, Math.ceil(target));
  } catch (err) {
    logger.warn({ err, chainId }, "Fee estimate failed, using fallback rate");
    return 10;
  }
}

export async function broadcastTransaction(
  chainId: string,
  isTestnet: boolean,
  rawHex: string,
): Promise<string> {
  const net = requireNetwork(chainId, isTestnet);
  if (!net.apiUrl)
    throw new Error(`${chainId} has no Esplora endpoint configured`);
  const res = await fetch(`${net.apiUrl}/tx`, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: rawHex,
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.text();
  if (!res.ok) {
    throw new Error(`Broadcast rejected: ${body.trim().slice(0, 200)}`);
  }
  return body.trim();
}

/** Address that all inputs of a tx spend from, used to detect self-transfers. */
export function txTouchesAddress(tx: EsploraTx, address: string): boolean {
  return tx.vin.some(
    (input) => input.prevout?.scriptpubkey_address === address,
  );
}

/** Net amount received by `address` from `tx` in base units. */
export function txReceivedAmount(tx: EsploraTx, address: string): bigint {
  const incoming = tx.vout
    .filter((out) => out.scriptpubkey_address === address)
    .reduce((sum, out) => sum + BigInt(out.value), 0n);
  const outgoing = tx.vin
    .filter((input) => input.prevout?.scriptpubkey_address === address)
    .reduce((sum, input) => sum + BigInt(input.prevout?.value ?? 0), 0n);
  return incoming - outgoing;
}

const DUST_LIMIT = 546n;

export async function sendUtxo(params: {
  chainId: string;
  isTestnet: boolean;
  privateKeyHex: string;
  fromAddress: string;
  toAddress: string;
  amount: bigint;
}): Promise<string> {
  const { chainId, isTestnet, privateKeyHex, fromAddress, toAddress, amount } =
    params;
  const network = utxoNetwork(chainId, isTestnet);

  if (!isValidUtxoAddress(chainId, toAddress, isTestnet)) {
    throw new Error("Invalid destination address");
  }

  const signer = ECPair.fromPrivateKey(keyBytes(privateKeyHex), { network });
  const payment = bitcoin.payments.p2wpkh({
    pubkey: Buffer.from(signer.publicKey),
    network,
  });

  const utxos = await listUtxos(chainId, fromAddress, isTestnet);
  if (utxos.length === 0) throw new Error("No spendable outputs found");

  const feeRate = await getFeeRate(chainId, isTestnet);

  const pickFee = (inputCount: number, outputCount: number) => {
    const vsize = 11 + inputCount * 68 + outputCount * 31;
    return BigInt(Math.ceil(vsize * feeRate));
  };

  let selected: EsploraUtxo[] = [];
  let total = 0n;
  for (const utxo of utxos) {
    selected.push(utxo);
    total += BigInt(utxo.value);
    const fee = pickFee(selected.length, 2);
    if (total >= amount + fee) break;
  }

  if (!selected.length) throw new Error("No spendable outputs found");

  let fee = pickFee(selected.length, 2);
  let change = total - amount - fee;

  if (change < 0n) {
    throw new Error("Insufficient balance to cover the amount and network fee");
  }

  if (change < DUST_LIMIT) {
    fee += change;
    change = 0n;
  }

  const psbt = new bitcoin.Psbt({ network });
  for (const utxo of selected) {
    psbt.addInput({
      hash: utxo.txid,
      index: utxo.vout,
      witnessUtxo: {
        script: payment.output!,
        value: BigInt(utxo.value),
      },
    });
  }
  psbt.addOutput({ address: toAddress, value: amount });
  if (change > 0n) {
    psbt.addOutput({ address: fromAddress, value: change });
  }

  psbt.signAllInputs(signer);
  psbt.finalizeAllInputs();

  const rawTx = psbt.extractTransaction();
  return broadcastTransaction(chainId, isTestnet, rawTx.toHex());
}

export function nativeDecimals(chainId: string): number {
  return getChain(chainId).nativeDecimals;
}
