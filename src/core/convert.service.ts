import { getPrices } from "./price.service.js";
import { formatUsd } from "../utils/format.js";

export interface ConversionResult {
  ok: boolean;
  error?: string;
  amount: string;
  from: string;
  to: string;
  result?: string;
  rate?: string;
  usdValue?: string;
}

const USD_ALIASES = new Set(["USD", "US$", "DOLLAR", "DOLLARS"]);

/** Crypto ↔ crypto and crypto ↔ USD conversion at the current spot price. */
export async function convertAmount(
  amount: number,
  fromSymbol: string,
  toSymbol: string,
): Promise<ConversionResult> {
  const from = fromSymbol.toUpperCase();
  const to = toSymbol.toUpperCase();

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      error: "Amount must be a positive number.",
      amount: String(amount),
      from,
      to,
    };
  }
  if (from === to) {
    return {
      ok: true,
      amount: String(amount),
      from,
      to,
      result: amount.toLocaleString("en-US", { maximumFractionDigits: 8 }),
      rate: `1 ${from} = 1 ${to}`,
    };
  }

  const fromIsUsd = USD_ALIASES.has(from);
  const toIsUsd = USD_ALIASES.has(to);

  const prices = await getPrices(
    [from, to].filter((symbol) => !USD_ALIASES.has(symbol)),
  );

  const fromUsd = fromIsUsd ? 1 : prices.get(from)?.price;
  const toUsd = toIsUsd ? 1 : prices.get(to)?.price;

  if (!fromUsd || !toUsd) {
    const missing = !fromUsd ? from : to;
    return {
      ok: false,
      error: `No price available for ${missing}. Try a major coin such as BTC, ETH, SOL, LTC, TRX or USDT.`,
      amount: String(amount),
      from,
      to,
    };
  }

  const usd = amount * fromUsd;
  const converted = usd / toUsd;
  const display =
    converted >= 1
      ? converted.toLocaleString("en-US", { maximumFractionDigits: 2 })
      : converted.toLocaleString("en-US", { maximumFractionDigits: 8 });

  const rate = toIsUsd
    ? `1 ${from} = ${formatUsd(fromUsd)}`
    : fromIsUsd
      ? `1 ${to} = ${formatUsd(toUsd)}`
      : `1 ${from} = ${(fromUsd / toUsd).toLocaleString("en-US", { maximumFractionDigits: 8 })} ${to}`;

  return {
    ok: true,
    amount: String(amount),
    from,
    to,
    result: display,
    rate,
    usdValue: formatUsd(usd),
  };
}
