const { posthogHost, posthogProjectToken } = require("../config");

const APP_NAME = "git-workflow-simulator";
const VALID_ERROR_CATEGORIES = new Set([
  "docker",
  "websocket",
  "terminal",
  "other",
]);
const VALID_EVENT_NAMES = new Set([
  "scenario_started",
  "scenario_completed",
  "command_executed",
  "hint_requested",
  "simulator_error",
]);
const VALID_COMMAND_CATEGORIES = new Set([
  "git",
  "other",
]);
const ALLOWED_PROPERTIES = new Set([
  "scenario_id",
  "scenario_name",
  "difficulty",
  "scenario_run_id",
  "run_number",
  "attempt_count",
  "completion_duration_ms",
  "command_category",
  "error_category",
]);

const isAnonymousDistinctId = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

const sanitizeProperties = (properties) => {
  const safe = {};

  for (const [key, value] of Object.entries(properties || {})) {
    if (!ALLOWED_PROPERTIES.has(key)) {
      continue;
    }

    if (
      typeof value === "string" &&
      value.length <= 160 &&
      !/[\u0000-\u001f\u007f]/.test(value)
    ) {
      safe[key] = value;
    } else if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0
    ) {
      safe[key] = value;
    }
  }

  if (
    safe.command_category &&
    !VALID_COMMAND_CATEGORIES.has(safe.command_category)
  ) {
    delete safe.command_category;
  }

  if (
    safe.error_category &&
    !VALID_ERROR_CATEGORIES.has(safe.error_category)
  ) {
    safe.error_category = "other";
  }

  return safe;
};

const captureEvent = async (
  eventName,
  distinctId,
  properties = {}
) => {
  if (
    !VALID_EVENT_NAMES.has(eventName) ||
    !posthogProjectToken ||
    !isAnonymousDistinctId(distinctId)
  ) {
    return false;
  }

  try {
    const response = await fetch(
      `${posthogHost.replace(/\/$/, "")}/capture/`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          api_key: posthogProjectToken,
          event: eventName,
          distinct_id: distinctId,
          properties: {
            ...sanitizeProperties(properties),
            app_name: APP_NAME,
          },
        }),
      }
    );

    return response.ok;
  } catch {
    return false;
  }
};

const captureSimulatorError = (sandbox, category) => {
  if (!VALID_ERROR_CATEGORIES.has(category)) {
    category = "other";
  }

  if (!sandbox || !sandbox.analyticsDistinctId) {
    return;
  }

  if (!(sandbox.reportedErrorCategories instanceof Set)) {
    sandbox.reportedErrorCategories = new Set();
  }

  if (sandbox.reportedErrorCategories.has(category)) {
    return;
  }

  sandbox.reportedErrorCategories.add(category);

  void captureEvent("simulator_error", sandbox.analyticsDistinctId, {
    scenario_id: sandbox.scenarioId,
    scenario_run_id: sandbox.analyticsRunId,
    error_category: category,
  });
};

module.exports = {
  APP_NAME,
  captureEvent,
  captureSimulatorError,
};
