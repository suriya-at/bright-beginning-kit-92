// Shared, client-safe types for store prices and comparison results.

export type StoreId = "steam" | "epic";

/** A price as the store reports it for the region. Amounts are in whole currency units (e.g. rupees). */
export interface StorePrice {
  store: StoreId;
  title: string;
  url: string;
  /** "available" = we have a regional price; "free"; "no-price" = listed but no regional price returned. */
  status: "available" | "free" | "no-price";
  currency: string | null;
  final: number | null;
  initial: number | null;
  discountPercent: number;
}

export interface GameSummary {
  /** "s<appid>" for a Steam-led result, "e<offerId>" for an Epic-only result. */
  id: string;
  title: string;
  image: string | null;
  steam: StorePrice | null;
  epic: StorePrice | null;
}

export interface GameDetails extends GameSummary {
  description: string | null;
  releaseDate: string | null;
  developer: string | null;
}

export interface SearchResponse {
  results: GameSummary[];
  /** Stores that failed to answer; the UI tells the user instead of hiding it. */
  errors: StoreId[];
}

export interface DetailsResponse {
  game: GameDetails | null;
  errors: StoreId[];
}
