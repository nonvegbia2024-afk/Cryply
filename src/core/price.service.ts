import { logger } from "../utils/logger.js";

interface PriceCache {
  price: number;
  change24h: number;
  fetchedAt: number;
}

const cache = new Map<string, PriceCache>();
const CACHE_TTL_MS = 60_000; // 1 minute
const REQUEST_TIMEOUT_MS = 8_000;

const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  LTC: "litecoin",
  TRX: "tron",
  POL: "matic-network",
  MATIC: "matic-network",
  SOL: "solana",
  AVAX: "avalanche-2",
  ARB: "arbitrum",
  OP: "optimism",
  USDC: "usd-coin",
  USDT: "tether",
  DAI: "dai",
  LINK: "chainlink",
  WETH: "weth",
  DOGE: "dogecoin",
  BNB: "binancecoin",
  XRP: "ripple",
  ADA: "cardano",
  TON: "the-open-network",
  XMR: "monero",
};

/** Symbols the price service can quote, sorted for stable menu ordering. */
export const PRICE_SYMBOLS = Object.keys(COINGECKO_IDS).sort();

export interface PriceInfo {
  symbol: string;
  price: number;
  change24h: number;
}

function toPriceInfo(symbol: string, entry: PriceCache): PriceInfo {
  return { symbol, price: entry.price, change24h: entry.change24h };
}

function cachedPrice(symbol: string): PriceInfo | null {
  const entry = cache.get(symbol);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt >= CACHE_TTL_MS) return null;
  return toPriceInfo(symbol, entry);
}

async function fetchPrices(
  symbols: string[],
): Promise<Map<string, { price: number; change24h: number }>> {
  const ids = [
    ...new Set(
      symbols
        .map((symbol) => COINGECKO_IDS[symbol])
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (ids.length === 0) return new Map();

  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true`,
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
  );
  if (!res.ok) {
    throw new Error(`CoinGecko responded with HTTP ${res.status}`);
  }

  const data = (await res.json()) as Record<
    string,
    { usd?: number; usd_24h_change?: number }
  >;

  const prices = new Map<string, { price: number; change24h: number }>();
  for (const [id, info] of Object.entries(data)) {
    prices.set(id, {
      price: info.usd ?? 0,
      change24h: info.usd_24h_change ?? 0,
    });
  }
  return prices;
}

export async function getPrice(symbol: string): Promise<PriceInfo | null> {
  const upper = symbol.toUpperCase();
  const cached = cachedPrice(upper);
  if (cached) return cached;

  const coingeckoId = COINGECKO_IDS[upper];
  if (!coingeckoId) return null;

  try {
    const prices = await fetchPrices([upper]);
    const info = prices.get(coingeckoId);
    if (!info) return null;

    const entry: PriceCache = { ...info, fetchedAt: Date.now() };
    cache.set(upper, entry);
    return toPriceInfo(upper, entry);
  } catch (err) {
    logger.error({ err, symbol }, "Price fetch failed");
    const stale = cache.get(upper);
    return stale ? toPriceInfo(upper, stale) : null;
  }
}

/** Batch quote: one CoinGecko request for every symbol that is not cached. */
export async function getPrices(
  symbols: string[],
): Promise<Map<string, PriceInfo>> {
  const results = new Map<string, PriceInfo>();
  const missing: string[] = [];

  for (const symbol of symbols) {
    const upper = symbol.toUpperCase();
    const cached = cachedPrice(upper);
    if (cached) {
      results.set(upper, cached);
    } else if (COINGECKO_IDS[upper]) {
      missing.push(upper);
    }
  }

  if (missing.length === 0) return results;

  try {
    const prices = await fetchPrices(missing);
    for (const symbol of missing) {
      const info = prices.get(COINGECKO_IDS[symbol]);
      if (!info) continue;
      const entry: PriceCache = { ...info, fetchedAt: Date.now() };
      cache.set(symbol, entry);
      results.set(symbol, toPriceInfo(symbol, entry));
    }
  } catch (err) {
    logger.error({ err, symbols: missing }, "Batch price fetch failed");
    for (const symbol of missing) {
      const stale = cache.get(symbol);
      if (stale) results.set(symbol, toPriceInfo(symbol, stale));
    }
  }

  return results;
}
