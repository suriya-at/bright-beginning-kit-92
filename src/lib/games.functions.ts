import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { detailsFor, searchBoth, trending } from "./stores.server";
import type { DetailsResponse, GameSummary, SearchResponse } from "./types";

export const searchGames = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().trim().min(1).max(100) }).parse(d))
  .handler(async ({ data }): Promise<SearchResponse> => searchBoth(data.q));

export const getGame = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^[se][A-Za-z0-9]{1,40}$/) }).parse(d))
  .handler(async ({ data }): Promise<DetailsResponse> => detailsFor(data.id));

export const getTrending = createServerFn({ method: "GET" }).handler(async (): Promise<GameSummary[]> => {
  try {
    return await trending();
  } catch (e) {
    console.error("[trending]", e);
    return [];
  }
});
