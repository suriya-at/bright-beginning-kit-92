import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/profile")({
  component: Profile,
});

type UserProfile = {
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
};

function Profile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        navigate({ to: "/login" });
        return;
      }

      setEmail(authData.user.email ?? "");

      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, avatar_url, phone, created_at")
        .eq("id", authData.user.id)
        .single();

      if (error) {
        setError(error.message);
      } else {
        setProfile(data);
      }

      setLoading(false);
    }

    loadProfile();
  }, [navigate]);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 text-center">
        Loading profile...
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20">
        <p className="text-red-500">Error: {error}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold">My Profile</h1>
      <p className="mt-2 text-muted-foreground">
        Manage your GamePrice account.
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-4">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt="Profile"
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary text-3xl font-bold text-primary-foreground">
              {profile?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          )}

          <div>
            <h2 className="text-xl font-semibold">
              {profile?.full_name || "GamePrice User"}
            </h2>
            <p className="text-sm text-muted-foreground">{email}</p>
          </div>
        </div>

        <div className="mt-8 space-y-5">
          <div>
            <p className="text-sm text-muted-foreground">Full name</p>
            <p className="mt-1 font-medium">
              {profile?.full_name || "Not provided"}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Email address</p>
            <p className="mt-1 font-medium">{email}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Phone number</p>
            <p className="mt-1 font-medium">
              {profile?.phone || "Not added"}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Account created</p>
            <p className="mt-1 font-medium">
              {profile?.created_at
                ? new Date(profile.created_at).toLocaleDateString()
                : "Unavailable"}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
         <button
  type="button"
  onClick={() => {
    console.log("Edit button clicked");
    window.location.href = "/profile/edit";
  }}
  className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
>
  Edit Profile
</button>

          <button
            onClick={handleLogout}
            className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium hover:bg-accent"
          >
            Logout
          </button>
        </div>
      </div>
    </main>
  );
}