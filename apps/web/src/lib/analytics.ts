
import posthog from "posthog-js";

export const APP_NAME = "git-workflow-simulator";

export function getAnalyticsDistinctId() {
  try {
    if (!posthog.__loaded) return "";

    const distinctId = posthog.get_distinct_id();

    return typeof distinctId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        distinctId
      )
      ? distinctId
      : "";
  } catch {
    return "";
  }
}

export function trackEvent(
  eventName: string,
  properties: Record<string, string | number | boolean | null | undefined> = {}
) {
  try {
    if (eventName !== "hint_requested") return;

    if (!posthog.__loaded) return;

    const allowedProperties = [
      "scenario_id",
      "scenario_name",
      "difficulty",
    ];

    const safeProperties: Record<string, string> = {};

    for (const key of allowedProperties) {
      const value = properties[key];

      if (typeof value === "string" && value.length <= 160) {
        safeProperties[key] = value;
      }
    }

    posthog.capture(eventName, {
      ...safeProperties,
      app_name: APP_NAME,
    });
  } catch {
    // Analytics must never interrupt a learner interaction.
  }
}
