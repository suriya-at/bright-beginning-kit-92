// Server-only store integrations: Steam store endpoints and the EGData API for Epic.
// Region is configurable; defaults to India (INR).
import { findBestMatch, matchScore } from "./matching";
import type { GameDetails, GameSummary, StorePrice } from "./types";

export const REGION = { steamCc: "in", epicCountry: "IN", currency: "INR" };
const EGDATA = () => process.env["EGDATA_API_URL"] ?? "https://api.egdata.app";
const TIMEOUT_MS = 8000;

// ---- tiny in-memory cache (per worker instance) ----
const cache = new Map<string, { at: number; value: unknown }>();
const TTL_MS = 10 * 60 * 1000;
async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await fn();
  if (cache.size > 300) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": "GamePrice/1.0", accept: "application/json" },
  });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

// ================= Steam =================
interface SteamSearchItem {
  type: string;
  name: string;
  id: number;
  price?: { currency: string; initial: number; final: number };
}

export const steamImage = (appId: number) =>
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;
const steamUrl = (appId: number) => `https://store.steampowered.com/app/${appId}/`;

function steamPrice(appId: number, name: string, p: SteamSearchItem["price"] | undefined, isFree = false): StorePrice {
  if (isFree) return { store: "steam", title: name, url: steamUrl(appId), status: "free", currency: REGION.currency, final: 0, initial: 0, discountPercent: 0 };
  if (!p || p.currency !== REGION.currency)
    return { store: "steam", title: name, url: steamUrl(appId), status: "no-price", currency: null, final: null, initial: null, discountPercent: 0 };
  const final = p.final / 100;
  const initial = p.initial / 100;
  return {
    store: "steam", title: name, url: steamUrl(appId), status: "available", currency: p.currency, final, initial,
    discountPercent: initial > 0 ? Math.round(((initial - final) / initial) * 100) : 0,
  };
}

export function steamSearch(term: string): Promise<SteamSearchItem[]> {
  return cached(`steam-search:${term.toLowerCase()}`, async () => {
    const d = (await getJson(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&cc=${REGION.steamCc}&l=en`,
    )) as { items?: SteamSearchItem[] };
    return (d.items ?? []).filter((i) => i.type === "app");
  });
}

interface SteamAppData {
  name: string;
  short_description?: string;
  header_image?: string;
  release_date?: { date?: string };
  developers?: string[];
  is_free?: boolean;
  price_overview?: { currency: string; initial: number; final: number };
}

export function steamDetails(appId: number): Promise<SteamAppData | null> {
  return cached(`steam-app:${appId}`, async () => {
    const d = (await getJson(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=${REGION.steamCc}&l=en`,
    )) as Record<string, { success: boolean; data?: SteamAppData }>;
    const entry = d[String(appId)];
    return entry?.success && entry.data ? entry.data : null;
  });
}

// ================= Epic (EGData) =================
interface EpicOffer {
  id: string;
  title: string;
  description?: string;
  offerType: string;
  prePurchase?: boolean | null;
  keyImages?: { type: string; url: string }[];
  offerMappings?: { pageSlug: string; pageType: string }[] | null;
  productSlug?: string | null;
  releaseDate?: string | null;
  developerDisplayName?: string | null;
  seller?: { name: string } | null;
  price?: { price: { currencyCode: string; discountPrice: number; originalPrice: number } } | null;
}

const PURCHASABLE = new Set(["BASE_GAME", "EDITION", "BUNDLE"]);

/** Only the offers that are the real, browsable store listing (EGData also returns test/hidden offers). */
function isStoreListing(o: EpicOffer): boolean {
  return (
    PURCHASABLE.has(o.offerType) &&
    !o.prePurchase &&
    !/^testing\b/i.test(o.title) &&
    (o.offerMappings ?? []).some((m) => m.pageType === "productHome" || m.pageType === "offer")
  );
}

const epicSlug = (o: EpicOffer) =>
  (o.offerMappings ?? []).find((m) => m.pageType === "productHome")?.pageSlug ??
  (o.offerMappings ?? [])[0]?.pageSlug ??
  o.productSlug ??
  null;

export function epicImage(o: EpicOffer): string | null {
  const imgs = (o.keyImages ?? []).filter((i) => i.url.startsWith("https://"));
  const pick = (t: string[]) => imgs.find((i) => t.includes(i.type))?.url;
  return pick(["OfferImageWide", "DieselStoreFrontWide", "featuredMedia"]) ?? pick(["OfferImageTall", "Thumbnail"]) ?? null;
}

function epicPrice(o: EpicOffer): StorePrice {
  const slug = epicSlug(o);
  const url = slug ? `https://store.epicgames.com/en-US/p/${slug}` : `https://store.epicgames.com/en-US/browse?q=${encodeURIComponent(o.title)}`;
  const p = o.price?.price;
  if (!p || p.currencyCode !== REGION.currency)
    return { store: "epic", title: o.title, url, status: "no-price", currency: null, final: null, initial: null, discountPercent: 0 };
  const final = p.discountPrice / 100;
  const initial = p.originalPrice / 100;
  if (initial === 0) return { store: "epic", title: o.title, url, status: "free", currency: p.currencyCode, final: 0, initial: 0, discountPercent: 0 };
  return {
    store: "epic", title: o.title, url, status: "available", currency: p.currencyCode, final, initial,
    discountPercent: Math.round(((initial - final) / initial) * 100),
  };
}

export function epicSearch(term: string): Promise<EpicOffer[]> {
  return cached(`epic-search:${term.toLowerCase()}`, async () => {
    const d = (await getJson(
      `${EGDATA()}/search/v2/search?title=${encodeURIComponent(term)}&country=${REGION.epicCountry}&limit=25`,
    )) as { offers?: EpicOffer[] };
    return (d.offers ?? []).filter(isStoreListing);
  });
}

export function epicOffer(id: string): Promise<EpicOffer | null> {
  return cached(`epic-offer:${id}`, async () => {
    const [offer, price] = await Promise.all([
      getJson(`${EGDATA()}/offers/${encodeURIComponent(id)}?country=${REGION.epicCountry}`) as Promise<EpicOffer>,
      (getJson(`${EGDATA()}/offers/${encodeURIComponent(id)}/price?country=${REGION.epicCountry}`) as Promise<EpicOffer["price"]>).catch(() => null),
    ]);
    return offer?.id ? { ...offer, price: price ?? null } : null;
  });
}

// ================= Combining =================
type Settled<T> = { ok: true; value: T } | { ok: false };
const settle = <T,>(p: Promise<T>): Promise<Settled<T>> =>
  p.then((value) => ({ ok: true as const, value })).catch((e) => {
    console.error("[store]", e instanceof Error ? e.message : e);
    return { ok: false as const };
  });

export async function searchBoth(q: string) {
  const [steam, epic] = await Promise.all([settle(steamSearch(q)), settle(epicSearch(q))]);
  const errors: ("steam" | "epic")[] = [];
  if (!steam.ok) errors.push("steam");
  if (!epic.ok) errors.push("epic");
  const steamItems = steam.ok ? steam.value.slice(0, 10) : [];
  const epicOffers = epic.ok ? epic.value : [];
  const used = new Set<string>();

  const results: GameSummary[] = steamItems.map((s) => {
    const m = findBestMatch(s.name, epicOffers.filter((o) => !used.has(o.id)), (o) => o.title);
    if (m) used.add(m.id);
    return { id: `s${s.id}`, title: s.name, image: steamImage(s.id), steam: steamPrice(s.id, s.name, s.price), epic: m ? epicPrice(m) : null };
  });
  // Epic-only games, de-duplicated by title, and only those resembling the query.
  const seen = new Set(results.map((r) => r.title.toLowerCase()));
  for (const o of epicOffers) {
    if (used.has(o.id) || seen.has(o.title.toLowerCase())) continue;
    seen.add(o.title.toLowerCase());
    results.push({ id: `e${o.id}`, title: o.title, image: epicImage(o), steam: null, epic: epicPrice(o) });
  }
  return { results: results.slice(0, 16), errors };
}

/** Find the Epic listing that is the same product as a Steam title. */
async function epicFor(title: string) {
  const offers = await epicSearch(title);
  return findBestMatch(title, offers, (o) => o.title);
}

export async function detailsFor(id: string): Promise<{ game: GameDetails | null; errors: ("steam" | "epic")[] }> {
  const errors: ("steam" | "epic")[] = [];
  if (id.startsWith("s")) {
    const appId = Number(id.slice(1));
    if (!Number.isInteger(appId) || appId <= 0) return { game: null, errors };
    const app = await settle(steamDetails(appId));
    if (!app.ok) errors.push("steam");
    const data = app.ok ? app.value : null;
    if (!data) return { game: null, errors };
    const epic = await settle(epicFor(data.name));
    if (!epic.ok) errors.push("epic");
    const e = epic.ok ? epic.value : null;
    return {
      errors,
      game: {
        id, title: data.name, image: data.header_image ?? steamImage(appId),
        description: data.short_description ?? null,
        releaseDate: data.release_date?.date ?? null,
        developer: data.developers?.join(", ") ?? null,
        steam: steamPrice(appId, data.name, data.price_overview, data.is_free),
        epic: e ? epicPrice(e) : null,
      },
    };
  }
  if (id.startsWith("e")) {
    const offer = await settle(epicOffer(id.slice(1)));
    if (!offer.ok) errors.push("epic");
    const o = offer.ok ? offer.value : null;
    if (!o) return { game: null, errors };
    const steam = await settle(steamSearch(o.title));
    if (!steam.ok) errors.push("steam");
    const s = steam.ok ? findBestMatch(o.title, steam.value, (i) => i.name) : null;
    return {
      errors,
      game: {
        id, title: o.title, image: epicImage(o),
        description: o.description ?? null,
        releaseDate: o.releaseDate ? new Date(o.releaseDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null,
        developer: o.developerDisplayName ?? o.seller?.name ?? null,
        steam: s ? steamPrice(s.id, s.name, s.price) : null,
        epic: epicPrice(o),
      },
    };
  }
  return { game: null, errors };
}

// Popular titles (Steam app IDs). Only the list is static; prices are fetched live.
const TRENDING: { appId: number; title: string }[] = [
  { appId: 1174180, title: "Red Dead Redemption 2" },
  { appId: 1091500, title: "Cyberpunk 2077" },
  { appId: 1245620, title: "ELDEN RING" },
  { appId: 990080, title: "Hogwarts Legacy" },
  { appId: 292030, title: "The Witcher 3: Wild Hunt" },
  { appId: 1593500, title: "God of War" },
  { appId: 2050650, title: "Resident Evil 4" },
  { appId: 3240220, title: "Grand Theft Auto V Enhanced" },
];

export async function trending(): Promise<GameSummary[]> {
  return cached("trending", async () => {
    const prices = await settle(
      getJson(`https://store.steampowered.com/api/appdetails?appids=${TRENDING.map((t) => t.appId).join(",")}&cc=${REGION.steamCc}&filters=price_overview`) as Promise<
        Record<string, { success: boolean; data?: { price_overview?: SteamSearchItem["price"] } | [] }>
      >,
    );
    return Promise.all(
      TRENDING.map(async (t) => {
        const entry = prices.ok ? prices.value[String(t.appId)] : undefined;
        const po = entry?.data && !Array.isArray(entry.data) ? entry.data.price_overview : undefined;
        const e = await settle(epicFor(t.title));
        return {
          id: `s${t.appId}`, title: t.title, image: steamImage(t.appId),
          steam: prices.ok ? steamPrice(t.appId, t.title, po) : null,
          epic: e.ok && e.value ? epicPrice(e.value) : null,
        };
      }),
    );
  });
}

export { matchScore };
