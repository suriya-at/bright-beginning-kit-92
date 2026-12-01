// Search history kept in the browser only (localStorage). No account needed.
import { useCallback, useEffect, useState } from "react";

const KEY = "gameprice:history";
const MAX = 8;

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function addToHistory(q: string) {
  const list = [q, ...read().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function useSearchHistory() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => setItems(read()), []);
  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setItems([]);
  }, []);
  return { items, clear };
}
