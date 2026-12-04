import { registerServiceWorker } from "../pwa";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { LogoMark } from "../components/Logo";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Page not found
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "GamePrice — Steam vs Epic price comparison" },
      {
        name: "description",
        content: "Compare PC game prices across Steam and Epic Games Store in India (INR).",
      },
      { name: "author", content: "Lovable" },
      { name: "theme-color", content: "#101218" },
      {
        property: "og:title",
        content: "GamePrice — Steam vs Epic price comparison",
      },
      {
        property: "og:description",
        content: "Compare PC game prices across Steam and Epic Games Store in India (INR).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      {
        rel: "apple-touch-icon",
        href: "/icons/icon-192.png",
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
  registerServiceWorker();
}, []);
  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
            <Link to="/" className="flex items-center gap-2">
              <LogoMark />
              <span className="font-display text-lg font-bold">GamePrice</span>
            </Link>
            <span className="hidden rounded-full border border-accent/50 px-2.5 py-0.5 text-xs font-medium text-accent sm:inline">
              Steam vs Epic
            </span>
            <nav className="ml-auto flex items-center gap-1 text-sm">
              <Link
                to="/"
                activeOptions={{ exact: true }}
                className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                Home
              </Link>
               <Link
                to="/search"
                search={{ q: "" }}
                className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                Search
              </Link>
                            <Link
                to="/wishlist"
                className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                Wishlist
              </Link>
              <Link
  to="/profile"
  className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
  activeProps={{ className: "text-foreground" }}
>
  Profile
</Link>

<Link
  to="/alerts"
  className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
  activeProps={{ className: "text-foreground" }}
>
  Alerts
</Link>
<Link
  to="/notifications"
  className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
  activeProps={{ className: "text-foreground" }}
>
  Notifications
</Link>
<Link
  to="/push"
  className="text-sm font-medium transition-colors hover:text-primary"
>
  Push Notifications
</Link>
            </nav>
          </div>
        </header>
        <Outlet />
        <footer className="mx-auto max-w-6xl px-4 py-10 text-xs text-muted-foreground">
          Prices are fetched live from Steam and Epic Games Store (via EGData) for India, in INR. Always confirm the final price on the store.
        </footer>
      </div>
    </QueryClientProvider>
  );
}