import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  async redirects() {
    // The app moved under /app (the marketing page took /). Keep bookmarks
    // and old share links (`/?import=…`) working; query strings carry over.
    const moved = ["trips", "inbox", "research", "settings", "support"];
    return [
      {
        source: "/",
        has: [{ type: "query", key: "import" }],
        destination: "/app",
        permanent: false,
      },
      // The native app opens its WebView at `/?native=true&theme=…`.
      {
        source: "/",
        has: [{ type: "query", key: "native", value: "true" }],
        destination: "/app",
        permanent: false,
      },
      { source: "/search", destination: "/app/research", permanent: true },
      ...moved.map((page) => ({
        source: `/${page}`,
        destination: `/app/${page}`,
        permanent: true,
      })),
      { source: "/board/:id", destination: "/app/board/:id", permanent: true },
      { source: "/trip/:id", destination: "/app/trip/:id", permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/array/:path*",
        destination: "https://eu-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
    ];
  },
  skipTrailingSlashRedirect: true,
  allowedDevOrigins: ['10.0.2.2'],
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
