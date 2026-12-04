import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    async function completeLogin() {
      const code = new URLSearchParams(window.location.search).get("code");

      if (!code) {
        setError("Authentication code not found.");
        return;
      }

      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        setError(error.message);
        return;
      }

      navigate({ to: "/profile" });
    }

    completeLogin();
  }, [navigate]);

  return (
    <main className="flex min-h-[75vh] items-center justify-center">
      <div className="text-center">
        {error ? (
          <p className="text-destructive">{error}</p>
        ) : (
          <p>Completing Google login...</p>
        )}
      </div>
    </main>
  );
}