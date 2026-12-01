// Matching the same game across Steam and Epic. Pure functions so they are easy to test.

// Edition words. If two titles carry different editions, they are different products.
const EDITION_PATTERNS: [RegExp, string][] = [
  [/\bgame of the year\b|\bgoty\b/, "goty"],
  [/\bdeluxe\b/, "deluxe"],
  [/\bultimate\b/, "ultimate"],
  [/\bgold\b/, "gold"],
  [/\bcomplete\b/, "complete"],
  [/\bdefinitive\b/, "definitive"],
  [/\bpremium\b/, "premium"],
  [/\bcollector'?s\b/, "collectors"],
  [/\bdigital\s+deluxe\b/, "deluxe"],
  [/\bstandard\b/, "standard"],
  [/\benhanced\b/, "enhanced"],
];

const NUMERALS: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10" };

/** Lowercase, drop ™®©, unify punctuation and roman numerals. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[™®©]/g, "")
    .replace(/&/g, " and ")
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/'/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMERALS[w] ?? w)
    .join(" ");
}

export interface ParsedTitle {
  base: string;
  editions: string[];
}

/** Split a title into its base name and the set of edition markers it carries. */
export function parseTitle(title: string): ParsedTitle {
  let n = normalizeTitle(title.replace(/[’`]/g, "'"));
  const editions = new Set<string>();
  for (const [re, tag] of EDITION_PATTERNS) {
    if (re.test(n)) {
      editions.add(tag);
      n = n.replace(re, " ");
    }
  }
  // "standard" means the plain game.
  editions.delete("standard");
  n = n.replace(/\bedition\b|\bversion\b/g, " ").replace(/\s+/g, " ").trim();
  return { base: n, editions: [...editions].sort() };
}

function bigrams(s: string): string[] {
  const t = s.replace(/\s/g, "");
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

/** Dice coefficient similarity, 0..1. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.length || !B.length) return 0;
  const counts = new Map<string, number>();
  for (const g of A) counts.set(g, (counts.get(g) ?? 0) + 1);
  let hits = 0;
  for (const g of B) {
    const c = counts.get(g) ?? 0;
    if (c > 0) {
      hits++;
      counts.set(g, c - 1);
    }
  }
  return (2 * hits) / (A.length + B.length);
}

const numbersIn = (s: string) => (s.match(/\d+/g) ?? []).join(",");

/**
 * Score how well two store titles describe the same product (0 = different).
 * Editions and numbers (sequels, years) must match exactly; the rest may differ slightly.
 */
export function matchScore(a: string, b: string): number {
  const pa = parseTitle(a);
  const pb = parseTitle(b);
  if (pa.editions.join() !== pb.editions.join()) return 0;
  if (numbersIn(pa.base) !== numbersIn(pb.base)) return 0;
  if (pa.base === pb.base) return 1;
  const s = similarity(pa.base, pb.base);
  return s >= 0.9 ? s : 0;
}

/** Pick the best-matching candidate for a title, or null when none is the same game. */
export function findBestMatch<T>(title: string, candidates: T[], getTitle: (c: T) => string): T | null {
  let best: T | null = null;
  let bestScore = 0;
  for (const c of candidates) {
    const s = matchScore(title, getTitle(c));
    if (s > bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}
