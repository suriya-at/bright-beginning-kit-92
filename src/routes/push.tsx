import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/push")({
  component: PushSettings,
});

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
}

function PushSettings() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function enableNotifications() {
    setLoading(true);
    setMessage("");

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in first.");
      }

      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("Push notifications are not supported by this browser.");
      }

      if (!("Notification" in window)) {
        throw new Error("Notifications are not supported.");
      }

      const publicKey = import.meta.env.VITE_PUSH_PUBLIC_KEY;

      if (!publicKey) {
        throw new Error("Push public key is missing.");
      }

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        throw new Error("Notification permission was not granted.");
      }

      const registration = await navigator.serviceWorker.ready;

      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subscriptionData = subscription.toJSON();

      if (!subscriptionData.endpoint || !subscriptionData.keys) {
        throw new Error("Could not read push subscription.");
      }

      const { error } = await supabase
        .from("push_subscriptions")
        .upsert(
          {
            user_id: user.id,
            endpoint: subscriptionData.endpoint,
            keys: subscriptionData.keys,
          },
          {
            onConflict: "user_id,endpoint",
          }
        );

      if (error) {
        throw error;
      }

      setMessage("Push notifications enabled successfully!");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  async function disableNotifications() {
    setLoading(true);
    setMessage("");

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please log in first.");
      }

      const registration = await navigator.serviceWorker.ready;

      const subscription =
        await registration.pushManager.getSubscription();

      if (subscription) {
        const { error } = await supabase
          .from("push_subscriptions")
          .delete()
          .eq("user_id", user.id)
          .eq("endpoint", subscription.endpoint);

        if (error) throw error;

        await subscription.unsubscribe();
      }

      setMessage("Push notifications disabled.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h1 className="text-2xl font-bold">
          Push Notifications
        </h1>

        <p className="mt-3 text-muted-foreground">
          Enable notifications to receive GamePrice price-drop alerts
          directly on your device.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={enableNotifications}
            disabled={loading}
            className="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50"
          >
            {loading ? "Please wait..." : "Enable Notifications"}
          </button>

          <button
            onClick={disableNotifications}
            disabled={loading}
            className="rounded-lg border border-border px-5 py-3 font-medium disabled:opacity-50"
          >
            Disable Notifications
          </button>
        </div>

        {message && (
          <p className="mt-5 text-sm" role="status">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}