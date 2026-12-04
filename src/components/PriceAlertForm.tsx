import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type PriceAlertFormProps = {
  gameId: string;
  gameTitle: string;
  store: "steam" | "epic";
  currentPrice: number | null;
};

export function PriceAlertForm({
  gameId,
  gameTitle,
  store,
  currentPrice,
}: PriceAlertFormProps) {
  const navigate = useNavigate();

  const [targetPrice, setTargetPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function createAlert(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const target = Number(targetPrice);

    if (!targetPrice || !Number.isFinite(target) || target <= 0) {
      setError(true);
      setMessage("Enter a valid target price.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        navigate({ to: "/login" });
        return;
      }

      const { error: saveError } = await supabase
        .from("price_alerts")
        .upsert(
          {
            user_id: user.id,
            game_id: gameId,
            game_title: gameTitle,
            store,
            target_price: target,
            is_active: true,
            is_triggered: false,
          },
          {
            onConflict: "user_id,game_id,store",
          }
        );

      if (saveError) throw saveError;

      setError(false);
      setMessage("Price alert saved successfully!");
      setTargetPrice("");
    } catch (err) {
      console.error("Price alert creation failed:", err);
      setError(true);
      setMessage("Could not save your alert. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={createAlert}
      className="rounded-xl border border-border bg-card p-4"
    >
      <div className="mb-3 flex items-center gap-2">
        <Bell className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">
          {store === "steam" ? "Steam" : "Epic Games"} Price Alert
        </h3>
      </div>

      {currentPrice !== null && (
        <p className="mb-3 text-sm text-muted-foreground">
          Current price: ₹{currentPrice.toLocaleString("en-IN")}
        </p>
      )}

      <label className="mb-2 block text-sm font-medium">
        Notify me when the price reaches:
      </label>

      <div className="flex gap-2">
        <div className="flex flex-1 items-center rounded-lg border border-input bg-background px-3">
          <span className="text-muted-foreground">₹</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="Enter target price"
            className="w-full bg-transparent px-2 py-2 text-sm outline-none"
            required
          />
        </div>

        <button
          type="submit"
          disabled={saving || currentPrice === null}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Set Alert"
          )}
        </button>
      </div>

      {currentPrice === null && (
        <p className="mt-2 text-xs text-muted-foreground">
          An INR price is currently unavailable for this store.
        </p>
      )}

      {message && (
        <p className={`mt-3 text-sm ${error ? "text-destructive" : "text-green-500"}`}>
          {message}
        </p>
      )}
    </form>
  );
}