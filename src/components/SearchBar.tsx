import { useNavigate } from "@tanstack/react-router";
import { Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface Props {
  initial?: string;
  /** Live mode: re-run the search ~450ms after the user stops typing. */
  live?: boolean;
  loading?: boolean;
  size?: "lg" | "md";
}

export function SearchBar({ initial = "", live = false, loading = false, size = "lg" }: Props) {
  const [value, setValue] = useState(initial);
  const navigate = useNavigate();
  const first = useRef(true);

  useEffect(() => setValue(initial), [initial]);

  const go = (q: string, replace = false) => {
    const t = q.trim();
    if (t) navigate({ to: "/search", search: { q: t }, replace });
  };

  // Debounced live search
  useEffect(() => {
    if (!live) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (value.trim().length < 2 || value.trim() === initial) return;
    const t = setTimeout(() => go(value, true), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, live]);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
      className={`group flex w-full items-center gap-2 rounded-2xl border border-border bg-card/80 p-2 backdrop-blur transition focus-within:shadow-glow ${size === "lg" ? "pl-5" : "pl-4"}`}
    >
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        aria-label="Search games"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search games like RDR2, Cyberpunk 2077, Elden Ring..."
        className={`min-w-0 flex-1 bg-transparent text-foreground placeholder:text-muted-foreground outline-hidden ${size === "lg" ? "py-3 text-base sm:text-lg" : "py-2 text-base"}`}
      />
      <button
        type="submit"
        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110 sm:px-6"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Search
      </button>
    </form>
  );
}
