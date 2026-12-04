import { PriceAlertForm } from "@/components/PriceAlertForm";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, Calendar, Monitor, Scale, Users } from "lucide-react";
import { GameImage } from "@/components/GameCard";
import { StoreCard } from "@/components/StoreCard";
import { compare, formatPrice } from "@/lib/comparison";
import { getGame } from "@/lib/games.functions";

const gameQuery = (id: string) =>
  queryOptions({
    queryKey: ["game", id],
    queryFn: async () => {
      const r = await getGame({ data: { id } });
      if (!r.game) throw notFound();
      return r;
    },
    staleTime: 5 * 60_000,
  });

export const Route = createFileRoute("/game/$id")({
  loader: ({ context, params }) => {
    if (!/^[se][A-Za-z0-9]{1,40}$/.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(gameQuery(params.id));
  },
  head: ({ loaderData }) => {
    const g = loaderData?.game;
    if (!g) return { meta: [{ title: "Game — GamePrice" }, { name: "robots", content: "noindex" }] };
    const title = `${g.title} price: Steam vs Epic — GamePrice`;
    const desc = `Compare ${g.title} prices on Steam and Epic Games Store in India (INR).`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(g.image ? [{ property: "og:image", content: g.image }, { name: "twitter:image", content: g.image }] : []),
      ],
    };
  },
  pendingComponent: DetailSkeleton,
  errorComponent: DetailError,
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Game not found</h1>
      <p className="mt-2 text-muted-foreground">We couldn't find this game on Steam or Epic Games Store.</p>
      <Link to="/" className="mt-6 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Back to home</Link>
    </main>
  ),
  component: GamePage,
});

function GamePage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(gameQuery(id));
  const g = data.game!;
  const v = compare(g.steam, g.epic);
  const both = !!g.steam && !!g.epic && g.steam.status !== "no-price" && g.epic.status !== "no-price";

  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-0 opacity-25 blur-3xl">
          <GameImage src={g.image} alt="" className="h-full w-full" />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center">
          <div>
            <button onClick={() => history.back()} className="mb-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <h1 className="text-3xl font-bold sm:text-5xl">{g.title}</h1>
            {g.description && <p className="mt-4 max-w-xl text-muted-foreground">{g.description}</p>}
            <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Meta icon={<Monitor className="h-4 w-4" />} label="Platform" value="PC (Windows)" />
              {g.releaseDate && <Meta icon={<Calendar className="h-4 w-4" />} label="Released" value={g.releaseDate} />}
              {g.developer && <Meta icon={<Users className="h-4 w-4" />} label="Developer" value={g.developer} />}
            </dl>
          </div>
          <GameImage src={g.image} alt={g.title} eager className="aspect-[460/215] w-full rounded-2xl border border-border" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex items-center gap-3 rounded-2xl border border-border bg-card px-5 py-4">
          <Scale className="h-5 w-5 shrink-0 text-accent" />
          {v.kind === "same" ? (
            <p className="font-semibold">SAME PRICE ON BOTH STORES</p>
          ) : v.kind === "best" && both ? (
            <p>
              <span className="font-semibold text-best">BEST PRICE: {v.store === "steam" ? "STEAM" : "EPIC GAMES"}</span>
              <span className="text-muted-foreground"> — save {formatPrice(v.savings, "INR")} ({v.savingsPercent}%) compared with the other store.</span>
            </p>
          ) : v.kind === "best" ? (
            <p>Only available with an INR price on <span className="font-semibold">{v.store === "steam" ? "Steam" : "Epic Games Store"}</span>.</p>
          ) : (
            <p className="text-muted-foreground">No comparable INR price available on either store.</p>
          )}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
  <StoreCard
    store="steam"
    price={g.steam}
    isBest={both && v.kind === "best" && v.store === "steam"}
    error={data.errors.includes("steam")}
  />

  <StoreCard
    store="epic"
    price={g.epic}
    isBest={both && v.kind === "best" && v.store === "epic"}
    error={data.errors.includes("epic")}
  />
</div>

{/* Price Alerts */}
<div className="mt-8">
  <h2 className="mb-4 text-2xl font-bold">Price Alerts</h2>

  <p className="mb-5 text-sm text-muted-foreground">
    Set your target price and get notified when the game becomes cheaper.
  </p>

  <div className="grid gap-4 md:grid-cols-2">
    <PriceAlertForm
      gameId={g.id}
      gameTitle={g.title}
      store="steam"
      currentPrice={
        g.steam && g.steam.status !== "no-price"
          ? g.steam.final
          : null
      }
    />

    <PriceAlertForm
      gameId={g.id}
      gameTitle={g.title}
      store="epic"
      currentPrice={
        g.epic && g.epic.status !== "no-price"
          ? g.epic.final
          : null
      }
    />
  </div>
</div>
      </section>
    </main>
  );
}

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10" aria-label="Loading">
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="mt-4 h-20 w-full max-w-xl animate-pulse rounded bg-muted" />
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="h-64 animate-pulse rounded-2xl bg-card" />
        <div className="h-64 animate-pulse rounded-2xl bg-card" />
      </div>
    </main>
  );
}

function DetailError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Prices didn't load</h1>
      <p className="mt-2 text-muted-foreground">The stores took too long to answer. Please try again.</p>
      <button onClick={() => { router.invalidate(); reset(); }} className="mt-6 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Try again</button>
    </main>
  );
}
