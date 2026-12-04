import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type PriceAlert = {
  id: string;
  game_id: string;
  game_title: string;
  store: "steam" | "epic";
  target_price: number;
  is_active: boolean;
  is_triggered: boolean;
  created_at: string;
};

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
});

function AlertsPage() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadAlerts() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          navigate({ to: "/login" });
          return;
        }

        const { data, error } = await supabase
          .from("price_alerts")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        setAlerts(data || []);
      } catch (error) {
        console.error("Could not load alerts:", error);
        setErrorMessage("Could not load your price alerts. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadAlerts();
  }, [navigate]);

  async function deleteAlert(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this price alert?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("price_alerts")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Could not delete alert:", error);
      alert("Could not delete alert. Please try again.");
      return;
    }

    setAlerts((previous) =>
      previous.filter((alert) => alert.id !== id)
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-10">
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <Bell className="h-7 w-7 text-primary" />

          <h1 className="text-3xl font-bold">
            My Price Alerts
          </h1>
        </div>

        <p className="mt-2 text-muted-foreground">
          Track your favourite games and their target prices.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : errorMessage ? (
        <div className="rounded-xl border border-destructive/30 bg-card p-6 text-center">
          <p className="text-destructive">{errorMessage}</p>

          <button
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-primary-foreground"
          >
            Try Again
          </button>
        </div>
      ) : alerts.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <Bell className="mx-auto h-12 w-12 text-muted-foreground" />

          <h2 className="mt-4 text-xl font-semibold">
            No price alerts yet
          </h2>

          <p className="mt-2 text-muted-foreground">
            Open a game and set your desired target price.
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
            {alerts.length} active or saved{" "}
            {alerts.length === 1 ? "alert" : "alerts"}
          </p>

          <div className="space-y-4">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5"
              >
                <div>
                  <Link
                    to="/game/$id"
                    params={{ id: alert.game_id }}
                    className="font-semibold hover:text-primary"
                  >
                    {alert.game_title}
                  </Link>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Store:{" "}
                    {alert.store === "steam"
                      ? "Steam"
                      : "Epic Games"}
                  </p>

                  <p className="mt-1 text-sm">
                    Target price:{" "}
                    <span className="font-semibold text-primary">
                      ₹
                      {Number(alert.target_price).toLocaleString(
                        "en-IN"
                      )}
                    </span>
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Status:{" "}
                    <span
                      className={
                        alert.is_triggered
                          ? "font-semibold text-green-500"
                          : alert.is_active
                            ? "font-semibold text-primary"
                            : "font-semibold text-muted-foreground"
                      }
                    >
                      {alert.is_triggered
                        ? "Triggered"
                        : alert.is_active
                          ? "Active"
                          : "Paused"}
                    </span>
                  </p>
                </div>

                <button
                  onClick={() => deleteAlert(alert.id)}
                  className="flex items-center gap-2 rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  );
}