/**
 * Publishable third-party keys.
 *
 * The Lovable secrets system reserves the `VITE_*` prefix for internally-
 * managed values, so these public keys can't be stored as runtime secrets
 * and read via import.meta.env. They are committed here on purpose —
 * every one of them is designed to be visible to browser clients:
 *
 *   - Sentry DSN: scoped to a single project, rate-limited server-side
 *   - PostHog project key (phc_*): write-only ingestion key
 *   - Mapbox public token (pk.*): scoped per origin, not a secret
 *
 * If you ever need to rotate any of them, do it here AND in the matching
 * `*_TOKEN` / `*_DSN` runtime secret used by edge functions.
 */

export const PUBLIC_ENV = {
  SENTRY_DSN:
    "https://678ed5f40791464b694c4c433c13a6b4@o4511464159444992.ingest.us.sentry.io/4511464180023296",
  POSTHOG_KEY: "phc_upVAZCKnnRBF39BR4FxDAN69orEmxiSuME936kFLdrD3",
  POSTHOG_HOST: "https://us.i.posthog.com",
  MAPBOX_TOKEN:
    "pk.eyJ1IjoiYXZ2djE5IiwiYSI6ImNtcG9vajlzYzAybnoyc29rOHc1MmZhdHcifQ.MfmrRSP43NKdzOCZ0MHD2Q",
} as const;
