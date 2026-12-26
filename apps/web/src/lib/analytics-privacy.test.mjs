import assert from "node:assert/strict";
import { test } from "node:test";

import { sanitizePosthogEvent } from "./analytics-privacy.mjs";

test("PostHog event sanitizer adds app name and strips URL query and fragment data", () => {
  const sanitized = sanitizePosthogEvent({
    event: "hint_requested",
    properties: {
      scenario_id: "first-commit",
      $current_url:
        "https://simulator.example/session/abc?token=private-token#terminal",
      $initial_current_url:
        "https://simulator.example/session/abc?access_token=private-session-secret",
      $referrer:
        "https://simulator.example/browse?campaign=private-query",
      $initial_referrer: "not-a-valid-url",
      $pathname: "/session/another-id?token=private-path-token#terminal",
      $prev_pageview_url:
        "https://simulator.example/session/previous-id?token=private-prev-token",
      $prev_pageview_pathname: "/browse/git-basics?tab=overview#top",
      session_id: "private-session-id",
      simulatorSessionId: "private-session-id-alias",
    },
  });

  assert.deepEqual(sanitized.properties, {
    scenario_id: "first-commit",
    $current_url: "https://simulator.example/session/[redacted]",
    $initial_current_url: "https://simulator.example/session/[redacted]",
    $referrer: "https://simulator.example/browse",
    $pathname: "/session/[redacted]",
    $prev_pageview_url:
      "https://simulator.example/session/[redacted]",
    $prev_pageview_pathname: "/browse/git-basics",
    app_name: "git-workflow-simulator",
  });
  assert.equal(
    JSON.stringify(sanitized).includes("private"),
    false
  );
});

test("PostHog URL sanitizer keeps ordinary paths while redacting session IDs from initial and previous URLs", () => {
  const sanitized = sanitizePosthogEvent({
    event: "hint_requested",
    properties: {
      $initial_referrer:
        "https://simulator.example/session/initial-id/next?token=secret#hint",
      $previous_url:
        "https://simulator.example/browse/git-basics?token=secret#top",
      $previous_pathname:
        "/session/previous-id/next?token=secret#terminal",
    },
  });

  assert.deepEqual(sanitized.properties, {
    $initial_referrer:
      "https://simulator.example/session/[redacted]/next",
    $previous_url:
      "https://simulator.example/browse/git-basics",
    $previous_pathname: "/session/[redacted]/next",
    app_name: "git-workflow-simulator",
  });
});
