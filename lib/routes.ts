/**
 * Every internal path in one place. The marketing page lives at `/`; the app
 * lives under `/app` (its pages are in the `app/app/` folder, because the
 * App Router folder is itself called `app`).
 */
export const routes = {
  home: "/",
  // Public pages outside the app.
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
  app: "/app",
  trips: "/app/trips",
  inbox: "/app/inbox",
  research: "/app/research",
  settings: "/app/settings",
  support: "/app/support",
  board: (id: string) => `/app/board/${id}`,
  trip: (id: string) => `/app/trip/${id}`,
} as const;
