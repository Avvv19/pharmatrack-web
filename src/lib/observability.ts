/**
 * Frontend observability init — Sentry + PostHog.
 *
 * Both are no-ops on the server (SSR) and gracefully skip if keys are
 * absent. All event/exception payloads pass through scrubPhi before send.
 */
import * as Sentry from "@sentry/react";
import posthog from "posthog-js";

import { PUBLIC_ENV } from "./public-env";
import { scrubPhi } from "./scrub-phi";

let initialized = false;

export function initObservability() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  if (PUBLIC_ENV.SENTRY_DSN) {
    Sentry.init({
      dsn: PUBLIC_ENV.SENTRY_DSN,
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      beforeSend(event) {
        return scrubPhi(event);
      },
      beforeBreadcrumb(breadcrumb) {
        return scrubPhi(breadcrumb);
      },
    });
  }

  if (PUBLIC_ENV.POSTHOG_KEY) {
    posthog.init(PUBLIC_ENV.POSTHOG_KEY, {
      api_host: PUBLIC_ENV.POSTHOG_HOST,
      autocapture: false,
      disable_session_recording: true,
      capture_pageview: true,
      capture_pageleave: true,
      sanitize_properties: (properties) => scrubPhi(properties),
    });
  }
}

export function trackEvent(name: string, props: Record<string, unknown> = {}) {
  if (typeof window === "undefined" || !PUBLIC_ENV.POSTHOG_KEY) return;
  posthog.capture(name, scrubPhi(props));
}

export function identifyUser(userId: string) {
  if (typeof window === "undefined" || !PUBLIC_ENV.POSTHOG_KEY) return;
  // user id only — never email or any PII
  posthog.identify(userId);
  Sentry.setUser({ id: userId });
}

export function resetIdentity() {
  if (typeof window === "undefined") return;
  if (PUBLIC_ENV.POSTHOG_KEY) posthog.reset();
  Sentry.setUser(null);
}
