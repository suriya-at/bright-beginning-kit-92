import { queryOptions, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, SearchX } from "lucide-react";
import { useEffect } from "react";
import { CardGridSkeleton } from "@/components/CardGridSkeleton";
import { GameCard } from "@/components/GameCard";
import { SearchBar } from "@/components/SearchBar";
import { searchGames } from "@/lib/games.functions";
import { addToHistory } from "@/lib/history";

const searchQuery = (q: string) =>
  queryOptions({ queryKey: ["search", q.toLowerCase()], queryFn: () => searchGames({ data: { q } }), staleTime: 5 * 60_000, enabled: q.length > 0 });

export const Route = createFileRoute("/search")({
  validateSearch: (s: Record<string, unknown>) => ({ q: typeof s["q"] === "string" ? s["q"].slice(0, 100) : "" }),
  head: () => ({
    meta: [
      { title: "Search games — GamePrice" },
      { name: "description", content: "Search any PC game and compare Steam and Epic Games Store prices in INR." },
      { property: "og:title", content: "Search games — GamePrice" },
      { property: "og:description", content: "Compare Steam and Epic Games Store prices in INR." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const STORE = { steam: "Steam", epic: "Epic Games Store" } as const;

function SearchPage() {
  const { q } = Route.useSearch();
  const query = q.trim();
  const res = useQuery(searchQuery(query));

  useEffect(() => {
    if (query && res.data && res.data.results.length > 0) addToHistory(query);
  }, [query, res.data]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <SearchBar initial={query} live size="md" loading={res.isFetching} />
      </div>

      <div className="mt-10">
        {!query ? (
          <p className="text-center text-muted-foreground">Type a game name to compare prices.</p>
        ) : res.isPending ? (
          <CardGridSkeleton />
        ) : res.isError ? (
          <Notice icon={<AlertTriangle className="h-6 w-6" />} title="Couldn't reach the price service" text="Check your connection and try again." retry={() => res.refetch()} />
        ) : (
          <>
            {res.data.errors.length > 0 && (
              <div className="mb-6 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                {res.data.errors.map((e) => STORE[e]).join(" and ")} didn't respond, so its prices are missing below.
              </div>
            )}
            {res.data.results.length === 0 ? (
              <Notice icon={<SearchX className="h-6 w-6" />} title={`No games found for “${query}”`} text="Try the full title, e.g. “Red Dead Redemption 2”." />
            ) : (
              <>
                <p className="mb-5 text-sm text-muted-foreground">
                  {res.data.results.length} results for <span className="text-foreground">“{query}”</span> · prices in ₹ for India
                </p>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {res.data.results.map((g, i) => (
                    <GameCard key={g.id} game={g} eager={i < 4} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Notice({ icon, title, text, retry }: { icon: React.ReactNode; title: string; text: string; retry?: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">{icon}</div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {retry && (
        <button onClick={retry} className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Try again
        </button>
      )}
    </div>
  );
}
