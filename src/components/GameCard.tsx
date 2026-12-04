import { Link, useNavigate } from "@tanstack/react-router";
import { ImageOff, Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { compare, formatPrice } from "@/lib/comparison";
import type { GameSummary, StorePrice } from "@/lib/types";
import { supabase } from "@/lib/supabase";

const STORE_NAME = { steam: "Steam", epic: "Epic" } as const;

function PriceCell({
  store,
  p,
  best,
}: {
  store: StorePrice["store"];
  p: StorePrice | null;
  best: boolean;
}) {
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
          <span className={`font-display text-base font-semibold ${best ? "text-best" : ""}`}>
            {formatPrice(p.final, p.currency)}
          </span>

          {p.discountPercent > 0 && (
            <span className="rounded bg-accent px-1 text-[11px] font-bold text-accent-foreground">
              -{p.discountPercent}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function GameImage({
  src,
  alt,
  eager = false,
  className = "",
}: {
  src: string | null;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);

  if (!src || broken) {
    return (
      <div className={`flex items-center justify-center bg-muted text-muted-foreground ${className}`}>
        <ImageOff className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      onError={() => setBroken(true)}
      className={`object-cover ${className}`}
    />
  );
}

export function GameCard({
  game,
  eager = false,
}: {
  game: GameSummary;
  eager?: boolean;
}) {
  const navigate = useNavigate();

  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const v = compare(game.steam, game.epic);

  const bothPriced =
    !!game.steam &&
    !!game.epic &&
    game.steam.status !== "no-price" &&
    game.epic.status !== "no-price";

  // Check whether this game is already in the user's wishlist.
  useEffect(() => {
    async function checkWishlist() {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from("wishlist")
        .select("id")
        .eq("user_id", user.id)
        .eq("game_id", game.id)
        .maybeSingle();

      if (error) {
        console.error("Wishlist check failed:", error.message);
        return;
      }

      setIsSaved(!!data);
    }

    checkWishlist();
  }, [game.id]);

  // Add or remove a game from the wishlist.
  async function toggleWishlist(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();

    if (saving) return;

    setSaving(true);

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        navigate({ to: "/login" });
        return;
      }

      if (isSaved) {
        const { error } = await supabase
          .from("wishlist")
          .delete()
          .eq("user_id", user.id)
          .eq("game_id", game.id);

        if (error) throw error;

        setIsSaved(false);
      } else {
        const { error } = await supabase
          .from("wishlist")
          .insert({
            user_id: user.id,
            game_id: game.id,
            game_title: game.title,
            game_image: game.image,
          });

        if (error) throw error;

        setIsSaved(true);
      }
    } catch (error) {
      console.error("Wishlist update failed:", error);
      alert("Could not update your wishlist. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:-translate-y-0.5 hover:border-primary/40">

      <Link
        to="/game/$id"
        params={{ id: game.id }}
        className="flex flex-1 flex-col"
      >
        <div className="relative aspect-[460/215] overflow-hidden">
          <GameImage
            src={game.image}
            alt={game.title}
            eager={eager}
            className="h-full w-full transition duration-500 group-hover:scale-[1.03]"
          />

          {v.kind === "best" && bothPriced && (
            <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
              Cheapest on {STORE_NAME[v.store]}
            </span>
          )}

          {v.kind === "same" && (
            <span className="absolute left-2 top-2 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-bold uppercase">
              Same price
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <h3 className="line-clamp-2 font-semibold leading-snug">
            {game.title}
          </h3>

          <div className="mt-auto grid grid-cols-2 gap-2">
            <PriceCell
              store="steam"
              p={game.steam}
              best={v.kind === "best" && v.store === "steam" && bothPriced}
            />

            <PriceCell
              store="epic"
              p={game.epic}
              best={v.kind === "best" && v.store === "epic" && bothPriced}
            />
          </div>
        </div>
      </Link>

      {/* Wishlist button */}
      <button
        onClick={toggleWishlist}
        disabled={saving}
        aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
        title={isSaved ? "Remove from wishlist" : "Add to wishlist"}
        className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/90 shadow-md backdrop-blur transition hover:scale-110 disabled:opacity-50"
      >
        <Heart
          className={`h-5 w-5 transition ${
            isSaved ? "fill-red-500 text-red-500" : "text-foreground"
          }`}
        />
      </button>
    </div>
  );
}