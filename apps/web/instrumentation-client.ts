import posthog from "posthog-js";
import { sanitizePosthogEvent } from "./src/lib/analytics-privacy.mjs";

const projectToken =
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;

if (projectToken) {
  posthog.init(projectToken, {
    api_host:
      process.env.NEXT_PUBLIC_POSTHOG_HOST ||
      "https://us.i.posthog.com",
    autocapture: false,
    capture_pageview: false,
    disable_session_recording: true,
    before_send: sanitizePosthogEvent,
  });
}
