import { ExternalLink } from "lucide-react";
import { formatPrice } from "@/lib/comparison";
import type { StorePrice } from "@/lib/types";

const META = {
  steam: { name: "Steam", cta: "View on Steam" },
  epic: { name: "Epic Games Store", cta: "View on Epic Games" },
} as const;

function StoreLogo({ store }: { store: StorePrice["store"] }) {
  if (store === "steam")
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current text-foreground" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-9.96 9.2l5.36 2.2a2.8 2.8 0 0 1 1.6-.5h.16l2.38-3.45v-.05a3.77 3.77 0 1 1 3.77 3.77h-.09l-3.4 2.42v.13a2.83 2.83 0 0 1-5.6.56L2.4 14.7A10 10 0 1 0 12 2Zm-4.73 15.2-1.23-.5a2.12 2.12 0 1 0 1.16-2.9l1.27.52a1.56 1.56 0 1 1-1.2 2.88Zm9.48-7.83a2.51 2.51 0 1 0-2.51 2.51 2.51 2.51 0 0 0 2.5-2.5Zm-4.4 0a1.89 1.89 0 1 1 1.89 1.89 1.89 1.89 0 0 1-1.89-1.89Z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 28" className="h-7 w-6 fill-current text-foreground" aria-hidden="true">
      <path d="M2 0h20a2 2 0 0 1 2 2v20.5L12 28 0 22.5V2a2 2 0 0 1 2-2Zm2.5 5v13h6v-2H6.8v-3.6h3.4v-2H6.8V7h3.7V5h-6Zm7.5 0v13h2.3v-4.6h1.2c2.3 0 3.6-1.3 3.6-4.2S17.8 5 15.5 5H12Zm2.3 2h1c1 0 1.5.6 1.5 2.2s-.5 2.2-1.5 2.2h-1V7Z" />
    </svg>
  );
}

export function StoreCard({ store, price, isBest, error }: { store: StorePrice["store"]; price: StorePrice | null; isBest: boolean; error: boolean }) {
  const m = META[store];
  return (
    <div className={`relative flex flex-col rounded-2xl border bg-card p-6 transition ${isBest ? "border-best/60 shadow-glow" : "border-border"}`}>
      {isBest && (
        <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-1 text-xs font-bold tracking-wide text-primary-foreground">BEST PRICE</span>
      )}
      <div className="flex items-center gap-3">
        <StoreLogo store={store} />
        <span className="font-display text-lg font-semibold">{m.name}</span>
      </div>

      <div className="mt-6 min-h-24">
        {error ? (
          <p className="text-muted-foreground">{m.name} didn't respond. Try again in a moment.</p>
        ) : !price ? (
          <p className="text-muted-foreground">Not available on {m.name}.</p>
        ) : price.status === "no-price" ? (
          <p className="text-muted-foreground">Listed, but no Indian (INR) price was returned.</p>
        ) : (
          <>
            <div className="flex items-baseline gap-3">
              <span className={`font-display text-4xl font-bold ${isBest ? "text-best" : ""}`}>{formatPrice(price.final, price.currency)}</span>
              {price.discountPercent > 0 && (
                <span className="rounded-md bg-accent px-2 py-0.5 text-sm font-bold text-accent-foreground">-{price.discountPercent}%</span>
              )}
            </div>
            {price.discountPercent > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">
                Original <span className="line-through">{formatPrice(price.initial, price.currency)}</span>
              </p>
            )}
            <p className="mt-2 text-sm text-muted-foreground">Available · {price.title}</p>
          </>
        )}
      </div>

      {price && !error && (
        <a
          href={price.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${isBest ? "bg-primary text-primary-foreground hover:brightness-110" : "bg-secondary text-secondary-foreground hover:bg-muted"}`}
        >
          {m.cta} <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}
