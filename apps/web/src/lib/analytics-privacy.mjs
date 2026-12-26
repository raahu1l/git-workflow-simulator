export const APP_NAME = "git-workflow-simulator";

const URL_PROPERTIES = [
  "$current_url",
  "$initial_current_url",
  "$prev_pageview_url",
  "$previous_url",
  "$referrer",
  "$initial_referrer",
];

const PATH_PROPERTIES = [
  "$pathname",
  "$prev_pageview_pathname",
  "$previous_pathname",
];

const SESSION_ID_PROPERTY_NAMES = new Set([
  "session_id",
  "sessionid",
  "simulator_session_id",
  "simulator_sessionid",
]);

const redactSessionPath = (pathname) =>
  pathname.replace(/(\/session\/)[^/]+/gi, "$1[redacted]");

export function sanitizePosthogEvent(event) {
  if (!event) {
    return null;
  }

  const properties = {
    ...event.properties,
    app_name: APP_NAME,
  };

  for (const key of Object.keys(properties)) {
    if (
      SESSION_ID_PROPERTY_NAMES.has(
        key
          .replace(/^\$/, "")
          .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
          .toLowerCase()
      )
    ) {
      delete properties[key];
    }
  }

  for (const key of URL_PROPERTIES) {
    const value = properties[key];
    if (typeof value !== "string") {
      continue;
    }

    try {
      const url = new URL(value);
      properties[key] =
        `${url.origin}${redactSessionPath(url.pathname)}`;
    } catch {
      delete properties[key];
    }
  }

  for (const key of PATH_PROPERTIES) {
    const value = properties[key];
    if (typeof value !== "string") {
      continue;
    }

    try {
      const url = new URL(value, "https://posthog.invalid");
      properties[key] = redactSessionPath(url.pathname);
    } catch {
      delete properties[key];
    }
  }

  return {
    ...event,
    properties,
  };
}
