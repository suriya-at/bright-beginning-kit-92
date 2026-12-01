import { queryOptions, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { History, TrendingUp, X } from "lucide-react";
import { CardGridSkeleton } from "@/components/CardGridSkeleton";
import { GameCard } from "@/components/GameCard";
import { SearchBar } from "@/components/SearchBar";
import { getTrending } from "@/lib/games.functions";
import { useSearchHistory } from "@/lib/history";

const trendingQuery = queryOptions({ queryKey: ["trending"], queryFn: () => getTrending(), staleTime: 5 * 60_000 });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GamePrice — Find your next game. Pay less." },
      { name: "description", content: "Compare PC game prices across Steam and Epic Games Store in one place, in Indian rupees." },
      { property: "og:title", content: "GamePrice — Find your next game. Pay less." },
      { property: "og:description", content: "Compare PC game prices across Steam and Epic Games Store in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  // Trending prices come from two live stores; load them after the page shows so the page stays fast.
  const trending = useQuery(trendingQuery);
  const history = useSearchHistory();
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-4xl px-4 pb-16 pt-20 text-center sm:pt-28">
          <h1 className="text-4xl font-bold sm:text-6xl">
            Find your next game. <span className="text-primary">Pay less.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            Compare PC game prices across Steam and Epic Games Store in one place.
          </p>
          <div className="mx-auto mt-10 max-w-2xl">
            <SearchBar />
          </div>
          {history.items.length > 0 && (
            <div className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-sm">
              <History className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span className="text-muted-foreground">Recent:</span>
              {history.items.map((q) => (
                <Link key={q} to="/search" search={{ q }} className="rounded-full border border-border bg-card px-3 py-1 hover:border-primary/50">
                  {q}
                </Link>
              ))}
              <button onClick={history.clear} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" /> Clear
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="text-2xl font-semibold">Trending games</h2>
          <span className="ml-auto text-sm text-muted-foreground">Live prices · India (₹)</span>
        </div>
        {trending.isPending ? (
          <CardGridSkeleton />
        ) : trending.data && trending.data.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {trending.data.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">Trending prices couldn't be loaded right now. Search still works.</p>
        )}
      </section>
    </main>
  );
}
