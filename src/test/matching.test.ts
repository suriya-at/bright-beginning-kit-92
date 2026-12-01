import { describe, expect, it } from "vitest";
import { compare } from "@/lib/comparison";
import { matchScore } from "@/lib/matching";
import type { StorePrice } from "@/lib/types";

describe("matching", () => {
  it("matches same title despite symbols and case", () => expect(matchScore("ELDEN RING™", "Elden Ring")).toBe(1));
  it("does not match base game to Ultimate Edition", () => expect(matchScore("Cyberpunk 2077", "Cyberpunk 2077 Ultimate Edition")).toBe(0));
  it("does not match different sequels", () => expect(matchScore("Resident Evil 4", "Resident Evil 2")).toBe(0));
  it("treats roman numerals as numbers", () => expect(matchScore("Grand Theft Auto V", "Grand Theft Auto 5")).toBe(1));
});

const p = (store: "steam" | "epic", final: number): StorePrice => ({ store, title: "x", url: "", status: "available", currency: "INR", final, initial: final, discountPercent: 0 });

describe("cheapest store", () => {
  it("picks the lower price and savings", () => expect(compare(p("steam", 899), p("epic", 961.5))).toEqual({ kind: "best", store: "steam", savings: 62.5, savingsPercent: 7 }));
  it("reports same price", () => expect(compare(p("steam", 500), p("epic", 500))).toEqual({ kind: "same" }));
});
