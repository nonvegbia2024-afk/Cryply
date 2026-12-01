import { createHash } from "node:crypto";
import bs58 from "bs58";
import { ethers } from "ethers";
import { requireNetwork } from "./chains.js";
import { config } from "../config.js";

const ADDRESS_PREFIX = 0x41;

function sha256d(data: Buffer): Buffer {
  const first = createHash("sha256").update(data).digest();
  return createHash("sha256").update(first).digest();
}

function base58CheckEncode(payload: Buffer): string {
  const checksum = sha256d(payload).subarray(0, 4);
  return bs58.encode(Buffer.concat([payload, checksum]));
}

function base58CheckDecode(value: string): Buffer {
  const decoded = Buffer.from(bs58.decode(value));
  if (decoded.length < 5) throw new Error("Invalid Tron address");
  const payload = decoded.subarray(0, decoded.length - 4);
  const checksum = decoded.subarray(decoded.length - 4);
  if (!sha256d(payload).subarray(0, 4).equals(checksum)) {
    throw new Error("Invalid Tron address checksum");
  }
  return payload;
}

/** 20-byte EVM style address → base58check Tron address starting with T. */
export function addressFromHex20(hex: string): string {
  const clean = hex.replace(/^0x/, "");
  const body = Buffer.from(clean, "hex");
  if (body.length !== 20) throw new Error("Expected a 20-byte address");
  return base58CheckEncode(
    Buffer.concat([Buffer.from([ADDRESS_PREFIX]), body]),
  );
}

/** Tron base58 address → hex with the 41 network prefix. */
export function tronAddressToHex(address: string): string {
  const payload = base58CheckDecode(address);
  if (payload[0] !== ADDRESS_PREFIX || payload.length !== 21) {
    throw new Error("Invalid Tron address");
  }
  return payload.toString("hex");
}

/** Hex address without the 41 prefix, left-padded to 32 bytes (ABI encoding). */
export function tronAddressToAbiWord(address: string): string {
  return tronAddressToHex(address).slice(2).padStart(64, "0");
}

export function isValidTronAddress(address: string): boolean {
  try {
    tronAddressToHex(address);
    return true;
  } catch {
    return false;
  }
}

function toSigningKey(privateKeyHex: string): ethers.SigningKey {
  return new ethers.SigningKey(
    privateKeyHex.startsWith("0x") ? privateKeyHex : `0x${privateKeyHex}`,
  );
}

export function tronAddressFromPrivateKey(privateKeyHex: string): string {
  const key = toSigningKey(privateKeyHex);
  const uncompressed = Buffer.from(key.publicKey.slice(2), "hex");
  const hash = ethers.keccak256(uncompressed.subarray(1));
  return addressFromHex20(hash.slice(-40));
}

async function tronRequest<T>(
  chainId: string,
  isTestnet: boolean,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const net = requireNetwork(chainId, isTestnet);
  if (!net.apiUrl) throw new Error("Tron endpoint is not configured");
  const res = await fetch(`${net.apiUrl}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      ...(config.tron.apiKey ? { "TRON-PRO-API-KEY": config.tron.apiKey } : {}),
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `TronGrid ${path} failed: HTTP ${res.status} ${text.slice(0, 160)}`,
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`TronGrid ${path} returned invalid JSON`);
  }
}

interface TronAccountResponse {
  data?: {
    balance?: number;
    trc20?: Record<string, string>[];
  }[];
}

export async function getTronAccount(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<{ balance: bigint; trc20: Record<string, bigint> }> {
  const body = await tronRequest<TronAccountResponse>(
    chainId,
    isTestnet,
    `/v1/accounts/${address}`,
  );
  const account = body.data?.[0];
  const trc20: Record<string, bigint> = {};
  for (const entry of account?.trc20 ?? []) {
    for (const [contract, raw] of Object.entries(entry)) {
      trc20[contract] = (trc20[contract] ?? 0n) + BigInt(raw);
    }
  }
  return { balance: BigInt(account?.balance ?? 0), trc20 };
}

export async function getTronBalance(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<string> {
  const { balance } = await getTronAccount(chainId, address, isTestnet);
  return balance.toString();
}

export interface TronTransferContract {
  txID: string;
  block_timestamp: number;
  ret?: { contractRet?: string }[];
  raw_data: {
    contract: {
      type: string;
      parameter: {
        value: { amount?: number; owner_address: string; to_address: string };
      };
    }[];
  };
}

export async function getTronTransfers(
  chainId: string,
  address: string,
  isTestnet: boolean,
): Promise<TronTransferContract[]> {
  const body = await tronRequest<{ data?: TronTransferContract[] }>(
    chainId,
    isTestnet,
    `/v1/accounts/${address}/transactions?only_confirmed=true&limit=50`,
  );
  return (body.data ?? []).filter(
    (tx) =>
      tx.raw_data.contract?.[0]?.type === "TransferContract" &&
      (tx.ret?.[0]?.contractRet ?? "SUCCESS") === "SUCCESS",
  );
}

export interface TronTrc20Transfer {
  transaction_id: string;
  block_timestamp: number;
  from: string;
  to: string;
  value: string;
  token_info: { address: string; decimals: number; symbol: string };
}

export async function getTronTrc20Transfers(
  chainId: string,
  address: string,
  contract: string,
  isTestnet: boolean,
): Promise<TronTrc20Transfer[]> {
  const body = await tronRequest<{ data?: TronTrc20Transfer[] }>(
    chainId,
    isTestnet,
    `/v1/accounts/${address}/transactions/trc20?only_confirmed=true&limit=50&contract_address=${contract}`,
  );
  return (body.data ?? []).filter((tx) => tx.to === address);
}

export async function getTronEnergyPrice(
  chainId: string,
  isTestnet: boolean,
): Promise<number> {
  const body = await tronRequest<{
    chainParameter?: { key: string; value?: number }[];
  }>(chainId, isTestnet, "/wallet/getchainparameters");
  const entry = body.chainParameter?.find((p) => p.key === "getEnergyFee");
  return entry?.value ?? 100;
}

function signTransaction(txID: string, privateKeyHex: string): string {
  const signature = toSigningKey(privateKeyHex).sign(
    `0x${txID.replace(/^0x/, "")}`,
  );
  const v = signature.v.toString(16).padStart(2, "0");
  return `${signature.r.slice(2)}${signature.s.slice(2)}${v}`;
}

async function broadcastSigned<T extends { txID: string }>(
  chainId: string,
  isTestnet: boolean,
  tx: T,
  signature: string,
): Promise<string> {
  const body = await tronRequest<{
    result?: boolean;
    txid?: string;
    message?: string;
    code?: string;
  }>(chainId, isTestnet, "/wallet/broadcasttransaction", {
    method: "POST",
    body: JSON.stringify({ ...tx, signature: [signature] }),
  });
  if (body.result === false) {
    const decoded = body.message
      ? Buffer.from(body.message, "hex").toString("utf8")
      : (body.code ?? "unknown error");
    throw new Error(`Broadcast rejected: ${decoded}`);
  }
  return body.txid ?? tx.txID;
}

/** Polls until the tx is in a block; throws when the receipt says it failed. */
export async function waitForTronTransaction(
  chainId: string,
  isTestnet: boolean,
  txID: string,
  timeoutMs = 60_000,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const info = await tronRequest<{
      blockNumber?: number;
      receipt?: { result?: string };
      result?: string;
    }>(chainId, isTestnet, "/wallet/gettransactioninfobyid", {
      method: "POST",
      body: JSON.stringify({ value: txID }),
    }).catch(() => null);

    if (info?.blockNumber) {
      const result = info.receipt?.result ?? info.result ?? "SUCCESS";
      if (result !== "SUCCESS") {
        throw new Error(`Transaction failed on-chain: ${result}`);
      }
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }
  return false;
}

export async function sendTron(params: {
  chainId: string;
  isTestnet: boolean;
  privateKeyHex: string;
  fromAddress: string;
  toAddress: string;
  amount: bigint;
}): Promise<string> {
  const { chainId, isTestnet, privateKeyHex, fromAddress, toAddress, amount } =
    params;
  if (!isValidTronAddress(toAddress))
    throw new Error("Invalid destination address");

  const tx = await tronRequest<{
    txID: string;
    Error?: string;
    raw_data_hex: string;
  }>(chainId, isTestnet, "/wallet/createtransaction", {
    method: "POST",
    body: JSON.stringify({
      owner_address: fromAddress,
      to_address: toAddress,
      amount: Number(amount),
      visible: true,
    }),
  });

  if (!tx.txID || tx.Error) {
    throw new Error(
      `Could not build Tron transfer: ${tx.Error ?? "unknown error"}`,
    );
  }

  const signature = signTransaction(tx.txID, privateKeyHex);
  return broadcastSigned(chainId, isTestnet, tx, signature);
}

export async function sendTrc20(params: {
  chainId: string;
  isTestnet: boolean;
  privateKeyHex: string;
  fromAddress: string;
  toAddress: string;
  contract: string;
  amount: bigint;
}): Promise<string> {
  const {
    chainId,
    isTestnet,
    privateKeyHex,
    fromAddress,
    toAddress,
    contract,
    amount,
  } = params;
  if (!isValidTronAddress(toAddress))
    throw new Error("Invalid destination address");

  const body = await tronRequest<{
    result?: { result?: boolean; message?: string };
    transaction?: { txID: string };
  }>(chainId, isTestnet, "/wallet/triggersmartcontract", {
    method: "POST",
    body: JSON.stringify({
      owner_address: fromAddress,
      contract_address: contract,
      function_selector: "transfer(address,uint256)",
      parameter: `${tronAddressToAbiWord(toAddress)}${amount
        .toString(16)
        .padStart(64, "0")}`,
      fee_limit: 100_000_000,
      call_value: 0,
      visible: true,
    }),
  });

  const tx = body.transaction;
  if (!tx?.txID || body.result?.result === false) {
    const message = body.result?.message
      ? Buffer.from(body.result.message, "hex").toString("utf8")
      : "contract call failed";
    throw new Error(`Could not build TRC20 transfer: ${message}`);
  }

  const signature = signTransaction(tx.txID, privateKeyHex);
  return broadcastSigned(chainId, isTestnet, tx, signature);
}
