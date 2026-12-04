import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Loader2, Trash2, CheckCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
};

export const Route = createFileRoute("/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNotifications() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          navigate({ to: "/login" });
          return;
        }

        const { data, error } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        setNotifications(data || []);
      } catch (error) {
        console.error("Notification loading failed:", error);
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, [navigate]);

  async function markAsRead(id: string) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      console.error("Could not mark notification as read:", error);
      return;
    }

    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === id
          ? { ...notification, is_read: true }
          : notification
      )
    );
  }

  async function markAllAsRead() {
    const unreadIds = notifications
      .filter((notification) => !notification.is_read)
      .map((notification) => notification.id);

    if (unreadIds.length === 0) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);

    if (error) {
      console.error("Could not mark all as read:", error);
      return;
    }

    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        is_read: true,
      }))
    );
  }

  async function deleteNotification(id: string) {
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Could not delete notification.");
      return;
    }

    setNotifications((previous) =>
      previous.filter((notification) => notification.id !== id)
    );
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Bell className="h-7 w-7 text-primary" />

            <h1 className="text-3xl font-bold">
              Notifications
            </h1>
          </div>

          <p className="mt-2 text-muted-foreground">
            Stay updated about your games and price alerts.
          </p>

          <p className="mt-2 text-sm text-primary">
            {unreadCount} unread notifications
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:bg-accent"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <Bell className="mx-auto h-12 w-12 text-muted-foreground" />

          <h2 className="mt-4 text-xl font-semibold">
            You're all caught up!
          </h2>

          <p className="mt-2 text-muted-foreground">
            You don't have any notifications yet.
          </p>

          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
          >
            Explore Games
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`flex items-start justify-between gap-4 rounded-xl border p-5 ${
                notification.is_read
                  ? "border-border bg-card"
                  : "border-primary/40 bg-primary/5"
              }`}
            >
              <div className="flex gap-3">
                <Bell
                  className={`mt-1 h-5 w-5 shrink-0 ${
                    notification.is_read
                      ? "text-muted-foreground"
                      : "text-primary"
                  }`}
                />

                <div>
                  <h3 className="font-semibold">
                    {notification.title}
                  </h3>

                  <p className="mt-1 text-sm text-muted-foreground">
                    {notification.message}
                  </p>

                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(notification.created_at).toLocaleString("en-IN")}
                  </p>

                  <span className="mt-2 inline-block text-xs text-primary">
                    {notification.type}
                  </span>

                  {!notification.is_read && (
                    <button
                      onClick={() => markAsRead(notification.id)}
                      className="mt-3 block text-sm font-medium text-primary hover:underline"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>

              <button
                onClick={() => deleteNotification(notification.id)}
                title="Delete notification"
                className="rounded-lg p-2 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}