const {
  getScenarioById,
} = require("./scenario.service");

const {
  startSandboxRun,
  completeSandboxRun,
} = require("./sandbox.service");

const {
  captureEvent,
} = require("./analytics.service");

const getScenarioProperties = (scenarioId) => {
  const fallbackProperties = {
    scenario_id: scenarioId,
    scenario_name: scenarioId,
    difficulty: "unspecified",
  };

  try {
    const scenario = getScenarioById(scenarioId);

    if (!scenario) {
      return fallbackProperties;
    }

    return {
      scenario_id: scenario.id,
      scenario_name:
        scenario.title || scenario.name || scenario.id,
      difficulty:
        typeof scenario.difficulty === "string"
          ? scenario.difficulty
          : "unspecified",
    };
  } catch {
    // Scenario metadata is optional analytics context. Never let its
    // lookup affect the simulator lifecycle or a successful operation.
    return {
      ...fallbackProperties,
    };
  }
};

const emitScenarioStarted = (sandbox) => {
  if (!sandbox?.analyticsDistinctId) {
    return;
  }

  const run = startSandboxRun(sandbox.sessionId);

  if (!run) {
    return;
  }

  void captureEvent(
    "scenario_started",
    sandbox.analyticsDistinctId,
    {
      ...getScenarioProperties(sandbox.scenarioId),
      scenario_run_id: run.scenarioRunId,
      run_number: run.runNumber,
    }
  );
};

const emitScenarioCompleted = (sandbox) => {
  if (!sandbox?.analyticsDistinctId) {
    return;
  }

  const run = completeSandboxRun(sandbox.sessionId);

  if (!run) {
    return;
  }

  void captureEvent(
    "scenario_completed",
    sandbox.analyticsDistinctId,
    {
      ...getScenarioProperties(sandbox.scenarioId),
      scenario_run_id: run.scenarioRunId,
      run_number: sandbox.runNumber,
      attempt_count: run.attemptCount,
      completion_duration_ms: run.completionDurationMs,
    }
  );
};

module.exports = {
  getScenarioProperties,
  emitScenarioStarted,
  emitScenarioCompleted,
};
