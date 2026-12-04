import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getGame } from "@/lib/games.functions";
import type { GameSummary } from "@/lib/types";
import { GameCard } from "@/components/GameCard";

export const Route = createFileRoute("/wishlist")({
  component: WishlistPage,
});

function WishlistPage() {
  const navigate = useNavigate();

  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWishlist() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          navigate({ to: "/login" });
          return;
        }

        const { data, error } = await supabase
          .from("wishlist")
          .select("game_id")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const results = await Promise.all(
          (data || []).map(async (item) => {
            try {
              const result = await getGame({
                data: { id: item.game_id },
              });

              return result.game || null;
            } catch {
              return null;
            }
          })
        );

        setGames(results.filter((game): game is GameSummary => game !== null));
      } catch (error) {
        console.error("Wishlist loading failed:", error);
      } finally {
        setLoading(false);
      }
    }

    loadWishlist();
  }, [navigate]);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-10">
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <Heart className="h-7 w-7 fill-red-500 text-red-500" />

          <h1 className="text-3xl font-bold">My Wishlist</h1>
        </div>

        <p className="mt-2 text-muted-foreground">
          All the games you've saved in one place.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : games.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <Heart className="mx-auto h-12 w-12 text-muted-foreground" />

          <h2 className="mt-4 text-xl font-semibold">
            Your wishlist is empty
          </h2>

          <p className="mt-2 text-muted-foreground">
            Browse games and click the heart to save your favourites.
          </p>

          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
          >
            Explore Games
          </Link>
        </div>
      ) : (
        <>
          <p className="mb-5 text-sm text-muted-foreground">
            {games.length} saved {games.length === 1 ? "game" : "games"}
          </p>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}