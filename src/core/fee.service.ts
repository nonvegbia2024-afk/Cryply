import { formatUnits } from "ethers";
import { CHAIN_IDS, getChain } from "../blockchain/chains.js";
import { getGasPrice } from "../blockchain/provider.js";
import { getFeeRate } from "../blockchain/utxo.js";
import { getTronEnergyPrice } from "../blockchain/tron.js";
import { logger } from "../utils/logger.js";

export interface FeeRow {
  chain: string;
  fee: string;
  note: string;
}

const EVM_FEE_CHAINS = [
  "ethereum",
  "polygon",
  "arbitrum",
  "optimism",
  "base",
  "avalanche",
] as const;

const NATIVE_TRANSFER_GAS = 21_000n;
const TYPICAL_UTXO_VBYTES = 140n;

function formatNative(raw: bigint, decimals: number, symbol: string): string {
  const value = formatUnits(raw, decimals);
  const numeric = Number(value);
  const display = numeric >= 0.01 ? numeric.toFixed(4) : numeric.toPrecision(3);
  return `~${display} ${symbol}`;
}

function gweiPerGas(gasPrice: bigint): string {
  const gwei = Number(formatUnits(gasPrice, "gwei"));
  return `${gwei < 0.01 ? gwei.toPrecision(3) : gwei.toFixed(2)} gwei`;
}

/**
 * Cost of a simple transfer on every chain the bot supports on this network.
 * Failures are skipped per chain so one dead RPC never hides the whole list.
 */
export async function getNetworkFees(isTestnet: boolean): Promise<FeeRow[]> {
  const rows: FeeRow[] = [];

  const supported = CHAIN_IDS.filter(
    (chainId) => !isTestnet || getChain(chainId).testnet !== null,
  );

  const evmRows = await Promise.all(
    supported
      .filter((chainId) => getChain(chainId).type === "evm")
      .map(async (chainId) => {
        const chain = getChain(chainId);
        try {
          const gasPrice = await getGasPrice(chainId, isTestnet);
          if (gasPrice <= 0n) return null;
          return {
            chain: chain.name,
            fee: formatNative(
              gasPrice * NATIVE_TRANSFER_GAS,
              chain.nativeDecimals,
              chain.nativeToken,
            ),
            note: gweiPerGas(gasPrice),
          } satisfies FeeRow;
        } catch (err) {
          logger.warn({ err, chainId }, "Gas price lookup failed");
          return null;
        }
      }),
  );
  rows.push(...evmRows.filter((row): row is FeeRow => row !== null));

  for (const chainId of ["bitcoin", "litecoin"]) {
    if (isTestnet && getChain(chainId).testnet === null) continue;
    const chain = getChain(chainId);
    try {
      const rate = await getFeeRate(chainId, isTestnet);
      rows.push({
        chain: chain.name,
        fee: formatNative(
          BigInt(rate) * TYPICAL_UTXO_VBYTES,
          chain.nativeDecimals,
          chain.nativeToken,
        ),
        note: `${rate} sat/vB | next block`,
      });
    } catch (err) {
      logger.warn({ err, chainId }, "Fee rate lookup failed");
    }
  }

  rows.push({
    chain: "Solana",
    fee: "0.000005 SOL",
    note: "flat base fee",
  });

  if (!isTestnet || getChain("tron").testnet !== null) {
    try {
      const energy = await getTronEnergyPrice("tron", isTestnet);
      rows.push({
        chain: "Tron",
        fee: formatNative(BigInt(energy) * 65_000n, 6, "TRX"),
        note: "TRC20 transfer, energy covered",
      });
    } catch (err) {
      logger.warn({ err }, "Tron energy price lookup failed");
    }
  }
  return rows;
}
