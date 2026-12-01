import { Link } from "@tanstack/react-router";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import { compare, formatPrice } from "@/lib/comparison";
import type { GameSummary, StorePrice } from "@/lib/types";

const STORE_NAME = { steam: "Steam", epic: "Epic" } as const;

function PriceCell({ store, p, best }: { store: StorePrice["store"]; p: StorePrice | null; best: boolean }) {
  return (
    <div className={`rounded-lg px-2.5 py-2 ${best ? "bg-best/10 ring-1 ring-best/40" : "bg-muted/60"}`}>
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {STORE_NAME[store]}
      </div>
      {!p ? (
        <div className="text-sm text-muted-foreground">Not listed</div>
      ) : p.status === "no-price" ? (
        <div className="text-sm text-muted-foreground">No INR price</div>
      ) : (
        <div className="flex items-baseline gap-1.5">
          <span className={`font-display text-base font-semibold ${best ? "text-best" : ""}`}>{formatPrice(p.final, p.currency)}</span>
          {p.discountPercent > 0 && <span className="rounded bg-accent px-1 text-[11px] font-bold text-accent-foreground">-{p.discountPercent}%</span>}
        </div>
      )}
    </div>
  );
}

export function GameImage({ src, alt, eager = false, className = "" }: { src: string | null; alt: string; eager?: boolean; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken)
    return (
      <div className={`flex items-center justify-center bg-muted text-muted-foreground ${className}`}>
        <ImageOff className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  return (
    <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} onError={() => setBroken(true)} className={`object-cover ${className}`} />
  );
}

export function GameCard({ game, eager = false }: { game: GameSummary; eager?: boolean }) {
  const v = compare(game.steam, game.epic);
  // Only call a store "cheapest" when both stores returned a comparable price.
  const bothPriced = !!game.steam && !!game.epic && game.steam.status !== "no-price" && game.epic.status !== "no-price";
  return (
    <Link
      to="/game/$id"
      params={{ id: game.id }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:-translate-y-0.5 hover:border-primary/40"
    >
      <div className="relative aspect-[460/215] overflow-hidden">
        <GameImage src={game.image} alt={game.title} eager={eager} className="h-full w-full transition duration-500 group-hover:scale-[1.03]" />
        {v.kind === "best" && bothPriced && (
          <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
            Cheapest on {STORE_NAME[v.store]}
          </span>
        )}
        {v.kind === "same" && (
          <span className="absolute left-2 top-2 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-bold uppercase">Same price</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="line-clamp-2 font-semibold leading-snug">{game.title}</h3>
        <div className="mt-auto grid grid-cols-2 gap-2">
          <PriceCell store="steam" p={game.steam} best={v.kind === "best" && v.store === "steam" && bothPriced} />
          <PriceCell store="epic" p={game.epic} best={v.kind === "best" && v.store === "epic" && bothPriced} />
        </div>
      </div>
    </Link>
  );
}
