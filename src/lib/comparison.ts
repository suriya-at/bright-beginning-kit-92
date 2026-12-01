import type { StorePrice } from "./types";

export type Verdict =
  | { kind: "best"; store: StorePrice["store"]; savings: number; savingsPercent: number }
  | { kind: "same" }
  | { kind: "none" };

const comparable = (p: StorePrice | null) =>
  p && (p.status === "available" || p.status === "free") && p.final !== null ? p : null;

/** Decide which store is cheapest. Only compares prices in the same currency. */
export function compare(steam: StorePrice | null, epic: StorePrice | null): Verdict {
  const s = comparable(steam);
  const e = comparable(epic);
  if (s && e) {
    if (s.currency !== e.currency && s.final !== 0 && e.final !== 0) return { kind: "none" };
    if (s.final === e.final) return { kind: "same" };
    const [low, high] = s.final! < e.final! ? [s, e] : [e, s];
    const savings = high.final! - low.final!;
    return { kind: "best", store: low.store, savings, savingsPercent: Math.round((savings / high.final!) * 100) };
  }
  const only = s ?? e;
  if (only) return { kind: "best", store: only.store, savings: 0, savingsPercent: 0 };
  return { kind: "none" };
}

export function formatPrice(amount: number | null, currency: string | null): string {
  if (amount === null) return "—";
  if (amount === 0) return "Free";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency ?? "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
